"""Analyst Agent formulating structured investigation findings (Story 6.2, FR22).

Conforms to FR22, D-10, D-11, and NFR-SEC-06.
"""

import asyncio
import concurrent.futures
import contextlib
import json
import logging
import re
import uuid
from collections import OrderedDict
from collections.abc import Callable
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from iryx.ai.ports import LLMClientFactory, LLMClientPort
from iryx.ai.prompts import build_system_prompt, wrap_forensic_data
from iryx.ai.registry import get_llm_client
from iryx.ai.schemas import LLMRole
from iryx.analytics.models import (
    Finding,
    FindingConfidence,
    FindingSeverity,
    FindingStatus,
    FindingType,
    Observation,
)
from iryx.analytics.schemas import FindingOut
from iryx.core.config import get_settings

logger = logging.getLogger("iryx.orchestrator.analyst")

MAX_CORRECTION_RETRIES: int = 2

ANALYST_SYSTEM_INSTRUCTIONS: str = (
    "Vous etes l'AnalystAgent d'IRYX. Votre mission est d'analyser rigoureusement "
    "les observations techniques normalisees issues des outils forensiques afin "
    "d'identifier les correlations, de formuler des hypotheses d'investigation et "
    "de proposer des constats structures (findings).\n\n"
    "REGLES STRICTES :\n"
    "1. Chaque constat (finding) doit obligatoirement etre etaye par des faits techniques "
    "reels issus des observations fournies.\n"
    "2. Chaque constat DOIT OBLIGATOIREMENT citer au moins un identifiant d'observation "
    "('observation_refs') et au moins un identifiant d'execution d'outil ('tool_execution_refs') "
    "figurant EXCLUSIVEMENT dans les donnees transmises.\n"
    "3. Il vous est FORMELLEMENT INTERDIT d'inventer des faits, des UUID d'observations "
    "ou des identifiants d'outils inexistants dans le contexte d'analyse.\n"
    "4. Si les observations ne presentent pas d'indices suspects ou de faits probants "
    "suffisants, renvoyez une liste vide de findings avec un summary explicatif.\n"
    "5. Les valeurs d'enumerations autorisees sont STRICTEMENT :\n"
    "   - severity : 'low', 'medium', 'high', 'critical'\n"
    "   - confidence : 'low', 'medium', 'high'\n"
    "   - finding_type : 'fact', 'inference', 'hypothesis'\n"
    "6. Votre reponse doit etre EXCLUSIVEMENT un objet JSON valide conforme au schema suivant :\n"
    "{\n"
    '  "summary": "Synthese concise de l\'analyse forensique",\n'
    '  "findings": [\n'
    "    {\n"
    '      "title": "<intitule_concis_du_constat>",\n'
    '      "severity": "<low|medium|high|critical>",\n'
    '      "confidence": "<low|medium|high>",\n'
    '      "finding_type": "<fact|inference|hypothesis>",\n'
    '      "observation_refs": ["<uuid_observation_existante>"],\n'
    '      "tool_execution_refs": ["<uuid_tool_execution_existant>"]\n'
    "    }\n"
    "  ]\n"
    "}\n"
    "N'ajoutez aucun texte d'introduction ni de conclusion en dehors du JSON."
)


class ProposedFinding(BaseModel):
    """Schema for a single finding proposed by the Analyst agent."""

    model_config = ConfigDict(arbitrary_types_allowed=True)

    title: str = Field(
        ...,
        min_length=1,
        max_length=255,
        description="Intitulé concis du constat d'investigation.",
    )
    severity: FindingSeverity = Field(
        ...,
        description="Niveau de sévérité ('low', 'medium', 'high', 'critical').",
    )
    confidence: FindingConfidence = Field(
        default=FindingConfidence.MEDIUM,
        description="Niveau de confiance ('low', 'medium', 'high').",
    )
    finding_type: FindingType = Field(
        default=FindingType.FACT,
        description="Classification ('fact', 'inference', 'hypothesis').",
    )
    status: FindingStatus = Field(
        default=FindingStatus.PROPOSED,
        description="Statut opérationnel initial ('proposed').",
    )
    observation_refs: list[uuid.UUID] = Field(
        ...,
        min_length=1,
        description="Identifiants d'observations justificatives réelles (min 1).",
    )
    tool_execution_refs: list[uuid.UUID] = Field(
        ...,
        min_length=1,
        description="Identifiants d'exécutions d'outils associées (min 1).",
    )

    @field_validator("title")
    @classmethod
    def validate_title_non_empty(cls, value: str) -> str:
        """Ensure title contains non-whitespace characters and is within bounds."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Le titre du constat ne peut pas être vide.")
        if len(cleaned) > 255:
            raise ValueError("Le titre du constat ne peut pas dépasser 255 caractères.")
        return cleaned


class AnalystOutput(BaseModel):
    """Structured output expected from LLM inference during analysis."""

    summary: str = Field(
        ...,
        description="Synthèse concise de l'analyse forensique.",
    )
    findings: list[ProposedFinding] = Field(
        default_factory=list,
        description="Liste des constats d'investigation formulés.",
    )


class AnalystResult(BaseModel):
    """Result returned by AnalystAgent execution."""

    model_config = ConfigDict(arbitrary_types_allowed=True)

    status: str = "completed"  # "completed" | "failed" | "paused"
    summary: str | None = None
    findings: list[FindingOut | ProposedFinding] = Field(default_factory=list)
    persisted_findings: list[FindingOut] = Field(default_factory=list)
    notification: str | None = None
    errors: list[str] = Field(default_factory=list)
    retries_used: int = 0


_CODE_BLOCK_REGEX = re.compile(r"```(?:json)?\s*([\s\S]*?)\s*```", flags=re.IGNORECASE)


def _extract_json_payload(raw_content: str) -> str:
    """Extract JSON payload reliably, supporting markdown code blocks and conversational text."""
    stripped = raw_content.strip()
    match = _CODE_BLOCK_REGEX.search(stripped)
    if match:
        return match.group(1).strip()
    start = stripped.find("{")
    end = stripped.rfind("}")
    if start != -1 and end != -1 and end > start:
        return stripped[start : end + 1].strip()
    return stripped


_MAX_ANALYST_OBSERVATIONS: int = 50
_MAX_ANALYST_CONTENT_CHARS: int = 800
_MAX_DB_OBSERVATIONS_FETCH: int = 500


def _extract_obs_fields(obs: Any) -> tuple[str, str, str, str, Any]:
    """Extract standardized (id, tool_name, tool_execution_id, ts_str, content) from an item."""
    if isinstance(obs, Observation):
        obs_id = str(obs.id)
        tool_name = obs.tool_name or "unknown"
        tool_exec_id = str(obs.tool_execution_id) if obs.tool_execution_id else ""
        ts = obs.timestamp_utc.isoformat() if obs.timestamp_utc else "N/A"
        content = obs.normalized_content or {}
    elif isinstance(obs, dict):
        obs_id = str(obs.get("id") or obs.get("observation_id") or "")
        tool_name = str(obs.get("tool_name") or "unknown")
        tool_exec_id = str(obs.get("tool_execution_id") or "")
        ts_raw = obs.get("timestamp_utc")
        ts = ts_raw.isoformat() if hasattr(ts_raw, "isoformat") else str(ts_raw or "N/A")
        content = obs.get("normalized_content") or obs.get("content") or {}
    else:
        obs_id = str(getattr(obs, "id", ""))
        tool_name = str(getattr(obs, "tool_name", "unknown"))
        tool_exec_id = str(getattr(obs, "tool_execution_id", "") or "")
        ts_attr = getattr(obs, "timestamp_utc", None)
        ts = ts_attr.isoformat() if hasattr(ts_attr, "isoformat") else str(ts_attr or "N/A")
        content = getattr(obs, "normalized_content", {}) or {}
    return obs_id, tool_name, tool_exec_id, ts, content


def _select_stratified_observations(
    raw_observations: list[Any],
    max_count: int = _MAX_ANALYST_OBSERVATIONS,
) -> tuple[list[Any], int]:
    """Select up to max_count observations via round-robin across tool executions/tools.

    Preserves exact order when len(raw_observations) <= max_count, and ensures multi-tool
    visibility when one parser (e.g. EVTX) emits hundreds of records before others.
    """
    if len(raw_observations) <= max_count:
        buckets_seen = {
            (_extract_obs_fields(o)[2] or _extract_obs_fields(o)[1]) for o in raw_observations
        }
        return list(raw_observations), max(1, len(buckets_seen))

    buckets: OrderedDict[str, list[Any]] = OrderedDict()
    for obs in raw_observations:
        _, tool_name, tool_exec_id, _, _ = _extract_obs_fields(obs)
        bucket_key = tool_exec_id or tool_name or "default"
        buckets.setdefault(bucket_key, []).append(obs)

    selected: list[Any] = []
    bucket_lists = list(buckets.values())
    cursors = [0] * len(bucket_lists)

    while len(selected) < max_count:
        progressed = False
        for b_idx, b_items in enumerate(bucket_lists):
            pos = cursors[b_idx]
            if pos < len(b_items):
                selected.append(b_items[pos])
                cursors[b_idx] = pos + 1
                progressed = True
                if len(selected) >= max_count:
                    break
        if not progressed:
            break

    return selected, len(buckets)


class AnalystAgent:
    """Forensic Analyst Agent interpreting technical observations to formulate findings (FR22)."""

    def __init__(
        self,
        llm_client: LLMClientPort | None = None,
        db: Session | None = None,
        llm_factory: LLMClientFactory | None = None,
        max_tokens: int | None = None,
    ) -> None:
        self._factory: LLMClientFactory = llm_factory or get_llm_client
        self._owns_llm_client: bool = llm_client is None
        self.llm_client: LLMClientPort = llm_client or self._factory(LLMRole.ANALYST)
        self.db = db
        settings = get_settings()
        self.max_tokens: int = (
            int(max_tokens) if max_tokens is not None else int(settings.analyst_max_tokens)
        )

    async def _complete_llm(self, messages: list[dict[str, Any]]) -> Any:
        """Invoke LLM completion with JSON mode and token cap, falling back on simple stubs."""
        try:
            return await self.llm_client.complete(
                messages=messages,
                temperature=0.0,
                max_tokens=self.max_tokens,
                response_format={"type": "json_object"},
            )
        except TypeError:
            return await self.llm_client.complete(messages=messages)

    def _format_observations(
        self,
        raw_observations: list[Any],
        tool_executions: list[Any] | None = None,
        total_available_count: int | None = None,
    ) -> tuple[str, set[str], set[str], set[str], set[str]]:
        """Format observations within a bounded context budget using stratified sampling.

        Returns:
            Tuple of (formatted_text, all_valid_obs_ids, all_valid_tool_exec_ids,
            prompt_obs_ids, prompt_tool_exec_ids).
        """
        lines: list[str] = []
        valid_obs_ids: set[str] = set()
        valid_tool_exec_ids: set[str] = set()
        prompt_obs_ids: set[str] = set()
        prompt_tool_exec_ids: set[str] = set()

        if tool_executions:
            for te in tool_executions:
                if isinstance(te, dict):
                    te_id = str(te.get("tool_execution_id") or te.get("id") or "")
                else:
                    te_id = str(getattr(te, "tool_execution_id", getattr(te, "id", "")) or "")
                if te_id:
                    valid_tool_exec_ids.add(te_id)

        for obs in raw_observations:
            obs_id, _, tool_exec_id, _, _ = _extract_obs_fields(obs)
            if obs_id:
                valid_obs_ids.add(obs_id)
            if tool_exec_id:
                valid_tool_exec_ids.add(tool_exec_id)

        selected_obs, bucket_count = _select_stratified_observations(
            raw_observations,
            max_count=_MAX_ANALYST_OBSERVATIONS,
        )
        effective_total = max(len(raw_observations), total_available_count or 0)
        if effective_total > len(selected_obs):
            lines.append(
                f"[NOTE CONTEXTE : Échantillon stratifié borné à {len(selected_obs)} observations "
                f"sur {effective_total} enregistrées en base "
                f"({bucket_count} outil(s)/source(s)).]\n"
            )

        for idx, obs in enumerate(selected_obs, 1):
            obs_id, tool_name, tool_exec_id, ts, content = _extract_obs_fields(obs)
            if obs_id:
                prompt_obs_ids.add(obs_id)
            if tool_exec_id:
                prompt_tool_exec_ids.add(tool_exec_id)

            try:
                content_str = (
                    json.dumps(content, ensure_ascii=False)
                    if not isinstance(content, str)
                    else content
                )
            except Exception:
                content_str = str(content)

            if len(content_str) > _MAX_ANALYST_CONTENT_CHARS:
                content_str = content_str[:_MAX_ANALYST_CONTENT_CHARS] + "... [tronqué]"

            lines.append(
                f"Observation #{idx} :\n"
                f"- ID: {obs_id}\n"
                f"- Outil: {tool_name}\n"
                f"- Tool Execution ID: {tool_exec_id}\n"
                f"- Horodatage UTC: {ts}\n"
                f"- Contenu normalisé: {content_str}\n"
            )

        if not prompt_tool_exec_ids and valid_tool_exec_ids:
            prompt_tool_exec_ids = set(sorted(valid_tool_exec_ids)[:_MAX_ANALYST_OBSERVATIONS])

        return (
            "\n".join(lines),
            valid_obs_ids,
            valid_tool_exec_ids,
            prompt_obs_ids,
            prompt_tool_exec_ids,
        )

    def _validate_finding_invariants(
        self,
        output: AnalystOutput,
        valid_obs_ids: set[str],
        valid_tool_exec_ids: set[str],
        prompt_obs_ids: set[str] | None = None,
        prompt_tool_exec_ids: set[str] | None = None,
    ) -> None:
        """Validate that all referenced UUIDs exist in the context without invention."""
        display_obs = sorted(prompt_obs_ids or valid_obs_ids)[:_MAX_ANALYST_OBSERVATIONS]
        display_tools = sorted(prompt_tool_exec_ids or valid_tool_exec_ids)[
            :_MAX_ANALYST_OBSERVATIONS
        ]

        for finding in output.findings:
            if not finding.observation_refs:
                raise ValueError(
                    f"Le constat '{finding.title}' doit obligatoirement citer au moins "
                    "une référence d'observation."
                )
            if not finding.tool_execution_refs:
                raise ValueError(
                    f"Le constat '{finding.title}' doit obligatoirement citer au moins "
                    "une référence d'exécution d'outil."
                )

            if valid_obs_ids:
                for ref in finding.observation_refs:
                    if str(ref) not in valid_obs_ids:
                        raise ValueError(
                            f"Référence d'observation inconnue ou fictive '{ref}' "
                            f"dans le constat '{finding.title}'. "
                            f"Observations valides disponibles dans le contexte : {display_obs}"
                        )

            if valid_tool_exec_ids:
                for ref in finding.tool_execution_refs:
                    if str(ref) not in valid_tool_exec_ids:
                        raise ValueError(
                            f"Référence d'exécution d'outil inconnue ou fictive '{ref}' "
                            f"dans le constat '{finding.title}'. "
                            f"Exécutions d'outils valides disponibles : {display_tools}"
                        )

    def _parse_and_validate(
        self,
        raw_output: str,
        valid_obs_ids: set[str],
        valid_tool_exec_ids: set[str],
        prompt_obs_ids: set[str] | None = None,
        prompt_tool_exec_ids: set[str] | None = None,
    ) -> AnalystOutput:
        """Deserialize JSON, validate Pydantic schema, and verify domain invariants."""
        cleaned = _extract_json_payload(raw_output)
        try:
            parsed = json.loads(cleaned)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Sortie LLM non-JSON ou malformée : {exc}") from exc

        if not isinstance(parsed, dict):
            raise ValueError("La sortie doit être un objet JSON avec 'summary' et 'findings'.")

        try:
            output = AnalystOutput.model_validate(parsed)
        except Exception as exc:
            raise ValueError(f"Violation du schéma AnalystOutput : {exc}") from exc

        self._validate_finding_invariants(
            output=output,
            valid_obs_ids=valid_obs_ids,
            valid_tool_exec_ids=valid_tool_exec_ids,
            prompt_obs_ids=prompt_obs_ids,
            prompt_tool_exec_ids=prompt_tool_exec_ids,
        )
        return output

    @staticmethod
    def _extract_run_tool_exec_uuids(tool_executions: list[Any] | None) -> list[uuid.UUID]:
        if not tool_executions:
            return []
        uuids: list[uuid.UUID] = []
        for te in tool_executions:
            raw_id = (
                te.get("tool_execution_id") or te.get("id")
                if isinstance(te, dict)
                else getattr(te, "tool_execution_id", getattr(te, "id", None))
            )
            if raw_id:
                with contextlib.suppress(ValueError, TypeError, AttributeError):
                    uuids.append(uuid.UUID(str(raw_id)))
        return uuids

    async def analyze(
        self,
        observations: list[Any] | None = None,
        tool_executions: list[Any] | None = None,
        case_id: uuid.UUID | str | None = None,
        run_id: uuid.UUID | str | None = None,
        incident_description: str | None = None,
        db: Session | None = None,
        *,
        progress_callback: Callable[[int, str], None] | None = None,
    ) -> AnalystResult:
        """Execute forensic analysis of observations to formulate structured findings."""
        session = db or self.db
        raw_observations: list[Any] = []
        total_db_count: int | None = None

        if observations is not None:
            raw_observations = list(observations)
            total_db_count = len(raw_observations)
        elif case_id is not None and session is not None:
            try:
                case_uuid = uuid.UUID(str(case_id))
                run_te_uuids = self._extract_run_tool_exec_uuids(tool_executions)
                if run_te_uuids:
                    total_db_count = (
                        session.scalar(
                            select(func.count(Observation.id)).where(
                                Observation.case_id == case_uuid,
                                Observation.tool_execution_id.in_(run_te_uuids),
                            )
                        )
                        or 0
                    )
                    stmt = (
                        select(Observation)
                        .where(
                            Observation.case_id == case_uuid,
                            Observation.tool_execution_id.in_(run_te_uuids),
                        )
                        .order_by(Observation.created_at.asc(), Observation.id.asc())
                        .limit(_MAX_DB_OBSERVATIONS_FETCH)
                    )
                    raw_observations = list(session.scalars(stmt).all())

                # Fallback to case-scoped observations if tool_executions filter yielded none
                if not raw_observations:
                    total_db_count = (
                        session.scalar(
                            select(func.count(Observation.id)).where(
                                Observation.case_id == case_uuid
                            )
                        )
                        or 0
                    )
                    stmt = (
                        select(Observation)
                        .where(Observation.case_id == case_uuid)
                        .order_by(Observation.created_at.asc(), Observation.id.asc())
                        .limit(_MAX_DB_OBSERVATIONS_FETCH)
                    )
                    raw_observations = list(session.scalars(stmt).all())
            except Exception as exc:
                logger.warning(
                    "Could not query observations from DB for case %s: %s",
                    case_id,
                    exc,
                )

        # 0-token short-circuit when no observations are available
        if not raw_observations:
            notification = (
                "Aucune observation technique probante disponible "
                "pour formuler des constats d'enquête."
            )
            logger.info("Analyst short-circuited (0 tokens): %s", notification)
            return AnalystResult(
                status="completed",
                summary=None,
                findings=[],
                persisted_findings=[],
                notification=notification,
                retries_used=0,
            )

        (
            obs_text,
            valid_obs_ids,
            valid_tool_exec_ids,
            prompt_obs_ids,
            prompt_tool_exec_ids,
        ) = self._format_observations(
            raw_observations=raw_observations,
            tool_executions=tool_executions,
            total_available_count=total_db_count,
        )

        wrapped_forensic_data = wrap_forensic_data(obs_text)

        system_prompt = build_system_prompt(
            role=LLMRole.ANALYST,
            custom_instructions=ANALYST_SYSTEM_INSTRUCTIONS,
        )

        user_content_parts = []
        if incident_description and incident_description.strip():
            user_content_parts.append(
                f"Demande initiale / Contexte du dossier :\n{incident_description.strip()}"
            )
        user_content_parts.append(
            "Consultez les observations techniques normalisées suivantes :\n"
            f"{wrapped_forensic_data}"
        )
        user_content_parts.append(
            "Analysez ces éléments techniques et formulez vos constats d'investigation (findings) "
            "au format JSON strict, en citant obligatoirement les identifiants d'observations et "
            "d'exécutions d'outils correspondants."
        )
        user_prompt = "\n\n".join(user_content_parts)

        messages: list[dict[str, Any]] = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ]

        def _notify(pct: int, msg: str) -> None:
            if progress_callback is None:
                return
            with contextlib.suppress(Exception):
                progress_callback(pct, msg)

        total_attempts = 1 + MAX_CORRECTION_RETRIES
        last_error = ""
        for attempt in range(total_attempts):
            pct = min(90, 20 + attempt * 30)
            _notify(
                pct,
                f"Inférence LLM Analyst (tentative {attempt + 1}/{total_attempts}, "
                f"{len(prompt_obs_ids)} observation(s) échantillonnée(s))...",
            )
            try:
                response = await self._complete_llm(messages=messages)
            except Exception as llm_exc:
                err_msg = f"Échec d'inférence LLM Analyst ({type(llm_exc).__name__}) : {llm_exc}"
                logger.error(
                    "Analyst LLM call failed on attempt %d: %s",
                    attempt + 1,
                    err_msg,
                    extra={
                        "context": {
                            "case_id": str(case_id) if case_id else None,
                            "run_id": str(run_id) if run_id else None,
                            "attempt": attempt + 1,
                        }
                    },
                )
                return AnalystResult(
                    status="failed",
                    summary=None,
                    findings=[],
                    persisted_findings=[],
                    errors=[err_msg],
                    retries_used=attempt,
                )

            raw_content = response.content

            try:
                output = self._parse_and_validate(
                    raw_output=raw_content,
                    valid_obs_ids=valid_obs_ids,
                    valid_tool_exec_ids=valid_tool_exec_ids,
                    prompt_obs_ids=prompt_obs_ids,
                    prompt_tool_exec_ids=prompt_tool_exec_ids,
                )

                # Batch-persist findings in a single DB transaction
                persisted: list[FindingOut] = []
                if session is not None and case_id is not None and output.findings:
                    case_uuid = uuid.UUID(str(case_id))
                    try:
                        created_models: list[Finding] = []
                        for pf in output.findings:
                            created_models.append(
                                Finding(
                                    case_id=case_uuid,
                                    title=pf.title,
                                    severity=pf.severity,
                                    confidence=pf.confidence,
                                    finding_type=pf.finding_type,
                                    status=FindingStatus.PROPOSED,
                                    observation_refs=list(dict.fromkeys(pf.observation_refs)),
                                    tool_execution_refs=list(
                                        dict.fromkeys(pf.tool_execution_refs)
                                    ),
                                )
                            )
                        session.add_all(created_models)
                        session.commit()
                        for created in created_models:
                            session.refresh(created)
                            persisted.append(
                                FindingOut.model_validate(created, from_attributes=True)
                            )
                    except Exception:
                        session.rollback()
                        raise

                logger.info(
                    "Analyst findings generated and validated successfully "
                    "(count: %d, retries: %d)",
                    len(output.findings),
                    attempt,
                )

                return AnalystResult(
                    status="completed",
                    summary=output.summary,
                    findings=persisted if persisted else output.findings,
                    persisted_findings=persisted,
                    notification=None,
                    retries_used=attempt,
                )

            except Exception as exc:
                last_error = str(exc)
                if attempt < MAX_CORRECTION_RETRIES:
                    logger.warning(
                        "Analyst validation failed on attempt %d: %s. Sending correction prompt.",
                        attempt + 1,
                        last_error,
                    )
                    messages.append({"role": "assistant", "content": raw_content})
                    # Strictly bound correction UUID hints to the IDs shown in the prompt
                    bounded_obs = sorted(prompt_obs_ids)[:_MAX_ANALYST_OBSERVATIONS]
                    bounded_tools = sorted(prompt_tool_exec_ids)[:_MAX_ANALYST_OBSERVATIONS]
                    obs_str = ", ".join(bounded_obs)
                    tools_str = ", ".join(bounded_tools)
                    correction_prompt = (
                        "La réponse précédente est invalide pour la raison suivante :\n"
                        f"{last_error}\n\n"
                        "Veuillez corriger le JSON en respectant STRICTEMENT les contraintes :\n"
                        "- Respecter le schéma JSON AnalystOutput avec 'summary' et 'findings'.\n"
                        "- Chaque constat dans 'findings' doit obligatoirement avoir :\n"
                        "  * 'title' (non vide, max 255 caractères)\n"
                        "  * 'severity' ('low', 'medium', 'high', 'critical')\n"
                        "  * 'confidence' ('low', 'medium', 'high')\n"
                        "  * 'finding_type' ('fact', 'inference', 'hypothesis')\n"
                        f"  * 'observation_refs' (au moins un UUID valide parmi : {obs_str})\n"
                        f"  * 'tool_execution_refs' (au moins un UUID valide parmi : {tools_str})\n"
                        "Répondez UNIQUEMENT avec le JSON valide, sans texte explicatif extérieur."
                    )
                    messages.append({"role": "user", "content": correction_prompt})
                else:
                    logger.error(
                        "Analyst failed after %d correction attempts. Last error: %s",
                        MAX_CORRECTION_RETRIES,
                        last_error,
                    )
                    return AnalystResult(
                        status="failed",
                        summary=None,
                        findings=[],
                        persisted_findings=[],
                        errors=[
                            f"Échec de validation des constats après {MAX_CORRECTION_RETRIES} "
                            f"tentatives de correction : {last_error}"
                        ],
                        retries_used=attempt,
                    )

        return AnalystResult(
            status="failed",
            summary=None,
            findings=[],
            persisted_findings=[],
            errors=["Échec inattendu lors de l'analyse des constats."],
            retries_used=MAX_CORRECTION_RETRIES,
        )

    def analyze_sync(
        self,
        observations: list[Any] | None = None,
        tool_executions: list[Any] | None = None,
        case_id: uuid.UUID | str | None = None,
        run_id: uuid.UUID | str | None = None,
        incident_description: str | None = None,
        db: Session | None = None,
        *,
        progress_callback: Callable[[int, str], None] | None = None,
    ) -> AnalystResult:
        """Synchronously execute analysis, safely closing owned HTTP clients per event loop."""

        async def _runner() -> AnalystResult:
            if self._owns_llm_client and getattr(self, "_sync_client_closed", False):
                self.llm_client = self._factory(LLMRole.ANALYST)
                self._sync_client_closed = False
            try:
                return await self.analyze(
                    observations=observations,
                    tool_executions=tool_executions,
                    case_id=case_id,
                    run_id=run_id,
                    incident_description=incident_description,
                    db=db,
                    progress_callback=progress_callback,
                )
            finally:
                if self._owns_llm_client:
                    close_fn = getattr(self.llm_client, "close", None)
                    if callable(close_fn):
                        with contextlib.suppress(Exception):
                            await close_fn()
                        self._sync_client_closed = True

        coro = _runner()
        try:
            asyncio.get_running_loop()
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
                future = executor.submit(asyncio.run, coro)
                return future.result()
        except RuntimeError:
            return asyncio.run(coro)
