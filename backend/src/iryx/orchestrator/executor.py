"""Procedural deterministic Executor Agent dispatching approved forensic tools (Story 5.5).

Conforms to FR17, D-08, D-09. Strictly zero LLM calls.
"""

import asyncio
import concurrent.futures
import hashlib
import logging
import time
import uuid
from collections.abc import Callable
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from iryx.core import config as _config
from iryx.core.exceptions import (
    EvidenceNotFoundInCaseException,
    PluginNotWhitelistedException,
    ToolExecutionFailedException,
    ToolExecutionTimeoutException,
    ToolNotFoundException,
    ValidationException,
)
from iryx.evidence.models import Evidence, IngestionRun, IngestionStatus
from iryx.gateway.base import ToolExecutionContext
from iryx.gateway.registry import ToolRegistry, get_tool_registry
from iryx.gateway.runner import ToolRunner
from iryx.orchestrator.schemas import InvestigationPlan, InvestigationPlanStep

logger = logging.getLogger("iryx.orchestrator.executor")


def _classify_tool_exception(exc: BaseException) -> str:
    """Classify a tool execution exception into a structured error category."""
    if isinstance(exc, (TimeoutError, ToolExecutionTimeoutException)):
        return "tool_timeout"
    if isinstance(exc, ToolNotFoundException):
        return "unknown_tool"
    if isinstance(exc, PluginNotWhitelistedException):
        return "plugin_not_whitelisted"
    if isinstance(exc, EvidenceNotFoundInCaseException):
        return "evidence_not_found"
    if isinstance(exc, ValidationException):
        return "validation_error"
    if isinstance(exc, ToolExecutionFailedException):
        return "tool_execution_error"
    return "unexpected_error"


class ExecutorResult(BaseModel):
    """Result returned by ExecutorAgent execution."""

    status: str = "completed"  # "completed" | "paused" | "failed"
    tool_executions: list[dict[str, Any]] = Field(default_factory=list)
    observations: list[dict[str, Any]] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)
    error_details: list[dict[str, Any]] = Field(default_factory=list)
    error_count: int = 0
    executed_steps_count: int = 0
    total_steps_count: int = 0
    truncated_steps_count: int = 0
    budget_exceeded: bool = False


class ExecutorAgent:
    """Procedural deterministic executor agent for investigation plans (FR17).

    Guarantees deterministic execution, strict evidence verification, bounded wall-clock
    duration budgets, per-evidence SHA-256 caching, and zero LLM calls.
    """

    def __init__(
        self,
        tool_runner: ToolRunner | None = None,
        tool_registry: ToolRegistry | None = None,
        db: Session | None = None,
        timeout_seconds: float | None = None,
        max_concurrency: int | None = None,
    ) -> None:
        settings = _config.get_settings()
        self.tool_registry = tool_registry or get_tool_registry()
        self.db = db
        self.tool_runner = tool_runner or ToolRunner(db=db, registry=self.tool_registry)
        self.timeout_seconds = (
            float(timeout_seconds)
            if timeout_seconds is not None
            else float(settings.executor_timeout_seconds)
        )
        self.max_concurrency = (
            max(1, int(max_concurrency))
            if max_concurrency is not None
            else max(1, int(settings.executor_max_concurrency))
        )

    @staticmethod
    def _is_step_blocking_and_continue(step: InvestigationPlanStep) -> tuple[bool, bool]:
        step_blocking = bool(
            getattr(step, "is_blocking", False) or step.parameters.get("is_blocking", False)
        )
        step_continue = bool(getattr(step, "continue_on_error", True))
        if "continue_on_error" in step.parameters:
            step_continue = bool(step.parameters["continue_on_error"])
        elif step_blocking:
            step_continue = False
        return step_blocking, step_continue

    @staticmethod
    def _preload_evidences_and_ingestions(
        session_db: Session,
        case_uuid: uuid.UUID,
        target_ids: set[uuid.UUID],
    ) -> tuple[dict[uuid.UUID, Evidence], dict[uuid.UUID, IngestionStatus]]:
        """Batch-load target Case Evidences and their latest IngestionRun statuses in 2 queries."""
        if not target_ids:
            return {}, {}

        evidences = list(
            session_db.scalars(
                select(Evidence).where(
                    Evidence.case_id == case_uuid,
                    Evidence.id.in_(target_ids),
                )
            ).all()
        )
        evidence_map = {ev.id: ev for ev in evidences}

        found_ids = set(evidence_map.keys())
        latest_ingestion_map: dict[uuid.UUID, IngestionStatus] = {}
        if found_ids:
            ingestions = list(
                session_db.scalars(
                    select(IngestionRun)
                    .where(IngestionRun.evidence_id.in_(found_ids))
                    .order_by(IngestionRun.started_at.desc())
                ).all()
            )
            for ing in ingestions:
                if ing.evidence_id not in latest_ingestion_map:
                    latest_ingestion_map[ing.evidence_id] = ing.status

        return evidence_map, latest_ingestion_map

    async def execute(
        self,
        plan: InvestigationPlan | dict[str, Any] | None,
        case_id: uuid.UUID | str | None,
        run_id: uuid.UUID | str | None = None,
        db: Session | None = None,
        *,
        fail_on_zero_executed: bool = False,
        progress_callback: Callable[[int, int, str], None] | None = None,
    ) -> ExecutorResult:
        """Execute steps in an approved investigation plan with integrity caching and budgets."""
        session_db = db or self.db
        started_perf = time.perf_counter()
        deadline = (
            started_perf + self.timeout_seconds if self.timeout_seconds > 0 else None
        )

        # 1. Resolve and validate the investigation plan
        plan_obj: InvestigationPlan | None = None
        if plan is not None:
            if isinstance(plan, InvestigationPlan):
                plan_obj = plan
            elif isinstance(plan, dict):
                try:
                    plan_obj = InvestigationPlan.model_validate(plan)
                except Exception as exc:
                    logger.error("Failed to parse provided investigation plan: %s", exc)
                    err_text = f"Format de plan d'investigation invalide : {exc}"
                    return ExecutorResult(
                        status="failed",
                        errors=[err_text],
                        error_details=[
                            {
                                "step_id": None,
                                "tool_name": None,
                                "category": "invalid_plan",
                                "message": err_text,
                            }
                        ],
                        error_count=1,
                    )

        # Fallback to database validated_plan if plan is omitted
        has_run_context = session_db is not None and case_id is not None and run_id is not None
        if plan_obj is None and has_run_context:
            try:
                from iryx.orchestrator.models import InvestigationRun

                case_uuid = uuid.UUID(str(case_id))
                run_uuid = uuid.UUID(str(run_id))
                run = session_db.scalar(
                    select(InvestigationRun).where(
                        InvestigationRun.id == run_uuid,
                        InvestigationRun.case_id == case_uuid,
                    )
                )
                if run is not None and run.validated_plan is not None:
                    plan_obj = InvestigationPlan.model_validate(run.validated_plan)
            except Exception as exc:
                logger.warning("Could not load validated_plan from DB: %s", exc)

        if plan_obj is None or not plan_obj.steps:
            logger.error("No valid investigation plan found for execution")
            err_text = "Aucun plan d'investigation validé disponible pour l'exécution."
            return ExecutorResult(
                status="failed",
                errors=[err_text],
                error_details=[
                    {
                        "step_id": None,
                        "tool_name": None,
                        "category": "missing_plan",
                        "message": err_text,
                    }
                ],
                error_count=1,
            )

        case_uuid_obj: uuid.UUID | None = None
        if case_id is not None:
            try:
                case_uuid_obj = uuid.UUID(str(case_id))
            except ValueError:
                case_uuid_obj = None

        run_uuid_obj: uuid.UUID | None = None
        if run_id is not None:
            try:
                run_uuid_obj = uuid.UUID(str(run_id))
            except ValueError:
                run_uuid_obj = None

        # Sort steps by step_id to ensure strict deterministic order
        ordered_steps = sorted(plan_obj.steps, key=lambda s: s.step_id)
        total_steps = len(ordered_steps)

        # Preload DB Evidence and IngestionRun records in batch when using a real SQLAlchemy Session
        is_real_db = isinstance(session_db, Session)
        evidence_map: dict[uuid.UUID, Evidence] = {}
        latest_ingestion_map: dict[uuid.UUID, IngestionStatus] = {}
        if is_real_db and case_uuid_obj is not None:
            target_ids = {s.target_evidence_id for s in ordered_steps}
            evidence_map, latest_ingestion_map = self._preload_evidences_and_ingestions(
                session_db=session_db,
                case_uuid=case_uuid_obj,
                target_ids=target_ids,
            )

        # Cache physical SHA-256 verification per evidence_id across steps in this run
        # Value is None when valid, or an error template containing "{step_id}"
        integrity_template_cache: dict[uuid.UUID, str | None] = {}

        tool_executions: list[dict[str, Any]] = []
        observations: list[dict[str, Any]] = []
        errors: list[str] = []
        error_details: list[dict[str, Any]] = []
        error_count: int = 0
        executed_steps_count: int = 0
        truncated_steps_count: int = 0
        processed_steps_count: int = 0
        is_paused: bool = False
        is_budget_exceeded: bool = False

        def _emit_progress(msg: str) -> None:
            if progress_callback is None:
                return
            pct = (
                max(0, min(99, round((processed_steps_count / total_steps) * 100)))
                if total_steps > 0
                else 0
            )
            try:
                progress_callback(pct, total_steps, msg)
            except Exception as cb_exc:
                logger.debug("Executor progress callback error: %s", cb_exc)

        def _record_error(step_obj: InvestigationPlanStep, category: str, message: str) -> None:
            nonlocal error_count
            errors.append(message)
            error_details.append(
                {
                    "step_id": step_obj.step_id,
                    "tool_name": step_obj.tool_name,
                    "category": category,
                    "message": message,
                }
            )
            error_count += 1

        # Partition steps into contiguous batches:
        # - Non-blocking steps (not blocking and continue_on_error) can run concurrently
        # - Blocking steps run as singleton sequential batches to preserve immediate halt
        batches: list[tuple[bool, list[InvestigationPlanStep]]] = []
        for step in ordered_steps:
            step_blocking, step_continue = self._is_step_blocking_and_continue(step)
            can_parallelize = not step_blocking and step_continue
            if can_parallelize and batches and batches[-1][0]:
                batches[-1][1].append(step)
            else:
                batches.append((can_parallelize, [step]))

        semaphore = asyncio.Semaphore(self.max_concurrency)

        async def _validate_step_prereqs(
            step: InvestigationPlanStep,
        ) -> tuple[dict[str, Any] | None, tuple[str, str] | None]:
            """Validate tool whitelist, evidence integrity (cached), and parameter confinement."""
            if not self.tool_registry.has(step.tool_name):
                err_msg = (
                    f"Étape {step.step_id} : L'outil '{step.tool_name}' n'est pas "
                    f"enregistré dans la Gateway."
                )
                logger.warning(err_msg)
                return None, ("unknown_tool", err_msg)

            if session_db is not None and case_uuid_obj is not None:
                if is_real_db:
                    evidence = evidence_map.get(step.target_evidence_id)
                else:
                    evidence = session_db.scalar(
                        select(Evidence).where(
                            Evidence.id == step.target_evidence_id,
                            Evidence.case_id == case_uuid_obj,
                        )
                    )
                if evidence is None:
                    err_msg = (
                        f"Étape {step.step_id} : La preuve ciblée '{step.target_evidence_id}' "
                        f"n'existe pas ou n'appartient pas au dossier {case_id}."
                    )
                    logger.warning(err_msg)
                    return None, ("evidence_not_found", err_msg)

                if not evidence.sha256 or not evidence.sha256.strip():
                    err_msg = (
                        f"Étape {step.step_id} : La preuve ciblée '{step.target_evidence_id}' "
                        f"n'est pas scellée (SHA-256 manquant)."
                    )
                    logger.warning(err_msg)
                    return None, ("evidence_unsealed", err_msg)

                if step.target_evidence_id in integrity_template_cache:
                    cached_tpl = integrity_template_cache[step.target_evidence_id]
                else:
                    if is_real_db:
                        ing_status = latest_ingestion_map.get(evidence.id)
                        cached_tpl = await asyncio.to_thread(
                            self._check_disk_integrity_template,
                            evidence=evidence,
                            latest_ingestion_status=ing_status,
                        )
                    else:
                        raw_err = self._verify_evidence_disk_integrity(
                            session_db=session_db,
                            evidence=evidence,
                            step_id=step.step_id,
                        )
                        cached_tpl = (
                            raw_err.replace(f"Étape {step.step_id} :", "Étape {step_id} :", 1)
                            if raw_err is not None
                            else None
                        )
                    integrity_template_cache[step.target_evidence_id] = cached_tpl

                if cached_tpl is not None:
                    integrity_error = cached_tpl.format(step_id=step.step_id)
                    logger.warning(integrity_error)
                    return None, ("evidence_integrity_failed", integrity_error)

            params = dict(step.parameters)
            if "file_path" in params and params["file_path"] is not None:
                err_msg = (
                    f"Étape {step.step_id} ({step.tool_name}) rejetée : "
                    "le paramètre 'file_path' est interdit dans le plan d'exécution ; "
                    "utilisez exclusivement 'target_evidence_id'."
                )
                logger.warning(err_msg)
                return None, ("parameter_security_violation", err_msg)

            if (
                "evidence_id" in params
                and params["evidence_id"] is not None
                and str(params["evidence_id"]) != str(step.target_evidence_id)
            ):
                err_msg = (
                    f"Étape {step.step_id} ({step.tool_name}) rejetée : "
                    "'evidence_id' ne correspond pas à 'target_evidence_id'."
                )
                logger.warning(err_msg)
                return None, ("parameter_security_violation", err_msg)

            params["evidence_id"] = str(step.target_evidence_id)
            return params, None

        async def _run_tool_step(
            step: InvestigationPlanStep,
            params: dict[str, Any],
        ) -> tuple[InvestigationPlanStep, Any | None, tuple[str, str] | None]:
            async with semaphore:
                if deadline is not None:
                    remaining = deadline - time.perf_counter()
                    if remaining <= 0:
                        msg = (
                            f"Étape {step.step_id} ({step.tool_name}) annulée : "
                            f"budget global Executor dépassé ({int(self.timeout_seconds)}s)."
                        )
                        return step, None, ("budget_exceeded", msg)
                else:
                    remaining = None

                ctx_case_id = case_uuid_obj or uuid.uuid4()
                context = ToolExecutionContext(
                    case_id=ctx_case_id,
                    agent_role="Executor",
                    evidence_id=step.target_evidence_id,
                    metadata={"step_id": step.step_id, "rationale": step.rationale},
                )
                _emit_progress(
                    f"Étape {step.step_id}/{total_steps} : exécution de '{step.tool_name}'..."
                )
                try:
                    coro = self.tool_runner.execute_tool(
                        tool_name=step.tool_name,
                        parameters=params,
                        context=context,
                    )
                    if remaining is not None:
                        res = await asyncio.wait_for(coro, timeout=remaining)
                    else:
                        res = await coro
                    return step, res, None
                except TimeoutError:
                    if deadline is not None and time.perf_counter() >= deadline:
                        err_msg = (
                            f"Étape {step.step_id} ({step.tool_name}) interrompue : "
                            f"budget global Executor dépassé ({int(self.timeout_seconds)}s)."
                        )
                        logger.error(err_msg)
                        return step, None, ("budget_exceeded", err_msg)
                    err_msg = f"Étape {step.step_id} ({step.tool_name}) a expiré."
                    logger.error(err_msg)
                    return step, None, ("tool_timeout", err_msg)
                except (
                    ToolExecutionTimeoutException,
                    ToolNotFoundException,
                    PluginNotWhitelistedException,
                    ValidationException,
                    EvidenceNotFoundInCaseException,
                    ToolExecutionFailedException,
                    Exception,
                ) as exc:
                    category = _classify_tool_exception(exc)
                    err_msg = f"Étape {step.step_id} ({step.tool_name}) a échoué : {exc}"
                    logger.error(err_msg)
                    return step, None, (category, err_msg)

        for can_parallelize, batch_steps in batches:
            if deadline is not None and time.perf_counter() >= deadline:
                next_step = batch_steps[0]
                msg = (
                    f"Budget global Executor dépassé ({int(self.timeout_seconds)}s) "
                    f"avant l'étape {next_step.step_id}."
                )
                logger.error(msg)
                _record_error(next_step, "budget_exceeded", msg)
                is_budget_exceeded = True
                break

            if not can_parallelize or len(batch_steps) == 1:
                step = batch_steps[0]
                step_blocking, step_continue = self._is_step_blocking_and_continue(step)
                params, prereq_err = await _validate_step_prereqs(step)
                if prereq_err is not None:
                    processed_steps_count += 1
                    _record_error(step, prereq_err[0], prereq_err[1])
                    _emit_progress(prereq_err[1])
                    if step_blocking or not step_continue:
                        is_paused = True
                        break
                    continue

                assert params is not None
                _, result, run_err = await _run_tool_step(step, params)
                processed_steps_count += 1
                if run_err is not None:
                    _record_error(step, run_err[0], run_err[1])
                    _emit_progress(run_err[1])
                    if run_err[0] == "budget_exceeded":
                        is_budget_exceeded = True
                        break
                    if step_blocking or not step_continue:
                        is_paused = True
                        break
                    continue

                assert result is not None
                executed_steps_count += 1
                is_trunc = bool((result.metadata or {}).get("truncated"))
                if is_trunc:
                    truncated_steps_count += 1
                tool_executions.append(
                    {
                        "step_id": step.step_id,
                        "tool_name": step.tool_name,
                        "tool_execution_id": str(result.tool_execution_id)
                        if result.tool_execution_id
                        else None,
                        "status": str(result.status),
                        "result_sha256": result.result_sha256,
                        "duration_ms": result.duration_ms,
                        "truncated": is_trunc,
                    }
                )
                for obs in result.observations:
                    observations.append(obs)
                _emit_progress(
                    f"Étape {step.step_id}/{total_steps} terminée ({step.tool_name} : "
                    f"{len(result.observations)} observation(s))."
                )
            else:
                # Pre-validate sequentially in step_id order, then run valid steps concurrently
                valid_tasks: list[tuple[InvestigationPlanStep, dict[str, Any]]] = []
                prereq_errors: dict[int, tuple[InvestigationPlanStep, str, str]] = {}
                for step in batch_steps:
                    params, prereq_err = await _validate_step_prereqs(step)
                    if prereq_err is not None:
                        prereq_errors[step.step_id] = (step, prereq_err[0], prereq_err[1])
                    else:
                        assert params is not None
                        valid_tasks.append((step, params))

                exec_outcomes: dict[
                    int, tuple[InvestigationPlanStep, Any | None, tuple[str, str] | None]
                ] = {}
                if valid_tasks:
                    gathered = await asyncio.gather(
                        *(_run_tool_step(s, p) for s, p in valid_tasks)
                    )
                    for out_step, out_res, out_err in gathered:
                        exec_outcomes[out_step.step_id] = (out_step, out_res, out_err)

                # Merge outcomes strictly in step_id order
                for step in batch_steps:
                    processed_steps_count += 1
                    if step.step_id in prereq_errors:
                        _, cat, msg = prereq_errors[step.step_id]
                        _record_error(step, cat, msg)
                        continue

                    _, result, run_err = exec_outcomes[step.step_id]
                    if run_err is not None:
                        _record_error(step, run_err[0], run_err[1])
                        if run_err[0] == "budget_exceeded":
                            is_budget_exceeded = True
                        continue

                    assert result is not None
                    executed_steps_count += 1
                    is_trunc = bool((result.metadata or {}).get("truncated"))
                    if is_trunc:
                        truncated_steps_count += 1
                    tool_executions.append(
                        {
                            "step_id": step.step_id,
                            "tool_name": step.tool_name,
                            "tool_execution_id": str(result.tool_execution_id)
                            if result.tool_execution_id
                            else None,
                            "status": str(result.status),
                            "result_sha256": result.result_sha256,
                            "duration_ms": result.duration_ms,
                            "truncated": is_trunc,
                        }
                    )
                    for obs in result.observations:
                        observations.append(obs)

                _emit_progress(
                    f"{processed_steps_count}/{total_steps} étape(s) traitée(s) "
                    f"({executed_steps_count} réussie(s))."
                )
                if is_budget_exceeded:
                    break

        has_runtime_failure = any(
            d.get("category")
            in {
                "tool_execution_error",
                "tool_timeout",
                "evidence_integrity_failed",
                "budget_exceeded",
            }
            for d in error_details
        )
        if is_budget_exceeded:
            final_status = "failed" if executed_steps_count == 0 else "paused"
        elif is_paused:
            final_status = "paused"
        elif (
            fail_on_zero_executed
            and executed_steps_count == 0
            and error_count > 0
            and (total_steps >= 2 or has_runtime_failure)
        ):
            final_status = "failed"
        else:
            final_status = "completed"

        elapsed_ms = max(0, int((time.perf_counter() - started_perf) * 1000))
        if final_status == "failed" or total_steps == 0:
            progress_pct = 0
        elif error_count == 0 and final_status == "completed":
            progress_pct = 100
        else:
            progress_pct = max(0, min(99, round((executed_steps_count / total_steps) * 100)))

        summary_msg = (
            f"{executed_steps_count}/{total_steps} outil(s) exécuté(s), "
            f"{len(observations)} observation(s)"
        )
        if error_count:
            summary_msg += f" ({error_count} erreur(s))"
        if truncated_steps_count:
            summary_msg += f" [{truncated_steps_count} sortie(s) bornée(s)]"
        err_summary = "\n".join(errors)[:2000] if errors else None

        # Update database state if identifiers and db session are available
        if session_db is not None and case_uuid_obj is not None and run_uuid_obj is not None:
            try:
                from iryx.orchestrator.services import InvestigationService

                service = InvestigationService(session_db)
                if final_status == "paused":
                    service.pause_at_executor(
                        case_id=case_uuid_obj,
                        run_id=run_uuid_obj,
                        error_count=error_count,
                        progress=progress_pct,
                        last_message=summary_msg,
                        error_message=err_summary,
                        duration_ms=elapsed_ms,
                    )
                elif final_status == "failed":
                    service.fail_executor_phase(
                        case_id=case_uuid_obj,
                        run_id=run_uuid_obj,
                        error_count=error_count,
                        last_message=summary_msg,
                        error_message=err_summary,
                        duration_ms=elapsed_ms,
                    )
                else:
                    service.complete_executor_phase(
                        case_id=case_uuid_obj,
                        run_id=run_uuid_obj,
                        error_count=error_count,
                        progress=progress_pct,
                        last_message=summary_msg,
                        error_message=err_summary,
                        duration_ms=elapsed_ms,
                    )
            except Exception as exc:
                logger.warning("Could not persist executor phase transition in DB: %s", exc)

        return ExecutorResult(
            status=final_status,
            tool_executions=tool_executions,
            observations=observations,
            errors=errors,
            error_details=error_details,
            error_count=error_count,
            executed_steps_count=executed_steps_count,
            total_steps_count=total_steps,
            truncated_steps_count=truncated_steps_count,
            budget_exceeded=is_budget_exceeded,
        )

    def execute_sync(
        self,
        plan: InvestigationPlan | dict[str, Any] | None,
        case_id: uuid.UUID | str | None,
        run_id: uuid.UUID | str | None = None,
        db: Session | None = None,
        *,
        fail_on_zero_executed: bool = False,
        progress_callback: Callable[[int, int, str], None] | None = None,
    ) -> ExecutorResult:
        """Synchronously execute all plan steps, safely handling active event loops."""
        coro = self.execute(
            plan=plan,
            case_id=case_id,
            run_id=run_id,
            db=db,
            fail_on_zero_executed=fail_on_zero_executed,
            progress_callback=progress_callback,
        )
        try:
            asyncio.get_running_loop()
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as thread_executor:
                future = thread_executor.submit(asyncio.run, coro)
                return future.result()
        except RuntimeError:
            return asyncio.run(coro)

    @staticmethod
    def _check_disk_integrity_template(
        *,
        evidence: Evidence,
        latest_ingestion_status: IngestionStatus | None,
    ) -> str | None:
        """Thread-safe disk SHA-256 and size verification returning a '{step_id}' error template."""
        settings = _config.get_settings()
        staging_dir = Path(settings.evidence_staging_path)
        storage_dir = Path(settings.evidence_storage_path)

        candidates = [
            staging_dir / f"{evidence.id}.bin",
            staging_dir / str(evidence.id),
            storage_dir / f"{evidence.id}.bin",
            storage_dir / str(evidence.id),
        ]

        target_path: Path | None = None
        for candidate in candidates:
            try:
                if candidate.is_file():
                    target_path = candidate
                    break
            except OSError:
                continue

        if target_path is None:
            if latest_ingestion_status == IngestionStatus.COMPLETED:
                return (
                    f"Étape {{step_id}} : Intégrité invérifiable — fichier physique introuvable "
                    f"pour la preuve '{evidence.original_name}' ({evidence.id})."
                )
            return None

        sha = hashlib.sha256()
        actual_size = 0
        try:
            with open(target_path, "rb") as handle:
                while chunk := handle.read(65536):
                    actual_size += len(chunk)
                    sha.update(chunk)
        except OSError as exc:
            return (
                f"Étape {{step_id}} : Impossible de relire la preuve '{evidence.original_name}' "
                f"sur disque : {exc}"
            )

        expected_sha = evidence.sha256.strip().lower() if evidence.sha256 else ""
        actual_sha = sha.hexdigest().lower()
        if expected_sha and actual_sha != expected_sha:
            return (
                f"Étape {{step_id}} : Altération détectée sur '{evidence.original_name}' — "
                f"SHA-256 disque ({actual_sha[:12]}...) != base ({expected_sha[:12]}...)."
            )
        if evidence.file_size > 0 and actual_size != evidence.file_size:
            return (
                f"Étape {{step_id}} : Troncature ou incohérence de taille sur "
                f"'{evidence.original_name}' ({actual_size} octets sur disque vs "
                f"{evidence.file_size} octets attendus)."
            )
        return None

    @classmethod
    def _verify_evidence_disk_integrity(
        cls,
        *,
        session_db: Session,
        evidence: Evidence,
        step_id: int,
    ) -> str | None:
        """Re-compute physical file SHA-256 and size before tool execution when backed by disk."""
        latest_ingestion = session_db.scalar(
            select(IngestionRun)
            .where(IngestionRun.evidence_id == evidence.id)
            .order_by(IngestionRun.started_at.desc())
        )
        latest_status = latest_ingestion.status if latest_ingestion is not None else None
        template = cls._check_disk_integrity_template(
            evidence=evidence,
            latest_ingestion_status=latest_status,
        )
        return template.format(step_id=step_id) if template is not None else None
