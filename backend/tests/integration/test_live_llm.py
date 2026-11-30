"""Opt-in live integration tests against the configured real LLM API (e.g. RodiumAi).

Run manually with:
    RUN_LIVE_LLM_TESTS=1 uv run pytest tests/integration/test_live_llm.py -m live_llm -v -s
"""

from __future__ import annotations

import os
import uuid
from datetime import UTC, datetime
from typing import Any

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import iryx.analytics.models  # noqa: F401
import iryx.auth.models  # noqa: F401
import iryx.cases.models  # noqa: F401
import iryx.evidence.models  # noqa: F401
import iryx.gateway.models  # noqa: F401
from iryx.ai.registry import get_llm_client, resolve_role_config
from iryx.ai.schemas import LLMMessage, LLMRole
from iryx.analytics.models import Observation
from iryx.auth.models import Organization, User
from iryx.cases.models import Case
from iryx.core.config import get_settings
from iryx.db.base import Base
from iryx.gateway.models import ToolExecution, ToolExecutionStatus
from iryx.gateway.registry import get_tool_registry
from iryx.orchestrator.analyst import AnalystAgent
from iryx.orchestrator.planner import PlannerAgent
from iryx.orchestrator.verifier import FindingVerifier, VerificationStatus
from iryx.reporting.pseudonymizer import DeterministicPseudonymizer
from iryx.reporting.rapporteur_agent import RapporteurAgent
from iryx.reporting.schemas import CANONICAL_SECTION_KEYS

pytestmark = pytest.mark.live_llm


def _require_live_llm_env() -> None:
    if os.environ.get("RUN_LIVE_LLM_TESTS") != "1":
        pytest.skip("Définissez RUN_LIVE_LLM_TESTS=1 pour exécuter les vrais tests LLM.")
    get_settings.cache_clear()
    settings = get_settings()
    if not settings.openai_api_key or settings.openai_api_key in {
        "dummy-key-for-local-dev",
        "local-demo-stub-key",
    }:
        pytest.skip("Aucune clé API LLM réelle configurée dans backend/.env (OPENAI_API_KEY).")


async def _close_if_supported(client: Any) -> None:
    close_fn = getattr(client, "close", None)
    if callable(close_fn):
        await close_fn()


@pytest.mark.asyncio
async def test_live_llm_connectivity_all_roles() -> None:
    """Verify raw Chat Completions connectivity for PLANNER, ANALYST, and RAPPORTEUR."""
    _require_live_llm_env()
    for role in (LLMRole.PLANNER, LLMRole.ANALYST, LLMRole.RAPPORTEUR):
        cfg = resolve_role_config(role)
        client = get_llm_client(role=role)
        try:
            response = await client.complete(
                messages=[
                    LLMMessage(role="system", content="Réponds uniquement par le mot OK."),
                    LLMMessage(role="user", content="Test de connectivité."),
                ],
                temperature=0.0,
                max_tokens=256,
            )
            assert response.content.strip(), (
                f"Réponse vide pour le rôle {role.value} ({cfg.model})"
            )
        finally:
            await _close_if_supported(client)


@pytest.mark.asyncio
async def test_live_planner_agent_generates_valid_plan() -> None:
    """Verify real LLM PlannerAgent produces a valid bounded InvestigationPlan."""
    _require_live_llm_env()
    ev_evtx = str(uuid.uuid4())
    ev_pf = str(uuid.uuid4())
    ev_csv = str(uuid.uuid4())

    client = get_llm_client(LLMRole.PLANNER)
    try:
        agent = PlannerAgent(
            llm_client=client,
            tool_registry=get_tool_registry(),
        )
        result = await agent.plan(
            incident_description=(
                "Incident de démonstration : exécution PowerShell suspecte sur SRV-AD01 "
                "et mouvement latéral potentiel."
            ),
            evidences=[
                {
                    "id": ev_evtx,
                    "original_name": "Security.evtx",
                    "file_size": 69632,
                    "detected_type": "application/x-ms-evtx",
                    "sha256": "a" * 64,
                },
                {
                    "id": ev_pf,
                    "original_name": "POWERSHELL.EXE-DEMO1234.pf",
                    "file_size": 4096,
                    "detected_type": "application/octet-stream",
                    "sha256": "b" * 64,
                },
                {
                    "id": ev_csv,
                    "original_name": "e2e_triage.csv",
                    "file_size": 512,
                    "detected_type": "text/csv",
                    "sha256": "c" * 64,
                },
            ],
        )
        assert result.status == "running"
        assert result.plan is not None
        assert 1 <= len(result.plan.steps) <= 10
    finally:
        await _close_if_supported(client)


@pytest.mark.asyncio
async def test_live_analyst_and_deterministic_verifier() -> None:
    """Verify real LLM AnalystAgent cites valid DB refs verified by FindingVerifier."""
    _require_live_llm_env()

    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    client = get_llm_client(LLMRole.ANALYST)

    try:
        with session_factory() as db:
            user = User(
                id=uuid.uuid4(),
                email="live-analyst@iryx.local",
                hashed_password="hash",
                is_active=True,
            )
            org = Organization(id=uuid.uuid4(), name="Live Test Org")
            db.add_all([user, org])
            db.flush()

            case = Case(
                id=uuid.uuid4(),
                organization_id=org.id,
                title="Test Live LLM Ransomware",
                description="Exécution PowerShell encodée détectée.",
                created_by=user.id,
            )
            db.add(case)
            db.flush()

            tool_exec_id = uuid.uuid4()
            obs_id = uuid.uuid4()
            tool_exec = ToolExecution(
                id=tool_exec_id,
                case_id=case.id,
                tool_name="parse_text_logs",
                tool_version="1.0.0",
                parameters={},
                status=ToolExecutionStatus.SUCCESS,
                result_sha256="d" * 64,
                agent_role="Executor",
            )
            observation = Observation(
                id=obs_id,
                case_id=case.id,
                tool_execution_id=tool_exec_id,
                tool_name="parse_text_logs",
                source_id=None,
                timestamp_utc=datetime(2026, 11, 24, 2, 14, 25, tzinfo=UTC),
                normalized_content={
                    "host": "SRV-AD01",
                    "user": "svc_backup",
                    "ip": "10.42.17.88",
                    "action": "powershell_encoded",
                    "details": "powershell.exe -EncodedCommand JABzAD0A...",
                },
            )
            db.add_all([tool_exec, observation])
            db.commit()

            analyst = AnalystAgent(llm_client=client, db=db)
            analyst_res = await analyst.analyze(
                case_id=case.id,
                incident_description=case.description,
                db=db,
            )
            assert analyst_res.status == "completed", f"Analyst errors: {analyst_res.errors}"
            assert len(analyst_res.persisted_findings) >= 1

            verifier = FindingVerifier(db=db)
            verif_res = await verifier.verify(case_id=case.id, db=db)
            assert verif_res.status == VerificationStatus.COMPLETED
            assert verif_res.verified_count >= 1
            assert verif_res.rejected_count == 0
    finally:
        await _close_if_supported(client)
        engine.dispose()


@pytest.mark.asyncio
async def test_live_rapporteur_with_h3_and_presidio() -> None:
    """Verify real LLM RapporteurAgent respects H3, Presidio tokens, and 8 canonical sections."""
    _require_live_llm_env()
    case_id = uuid.uuid4()
    pseudonymizer = DeterministicPseudonymizer(secret_key="live-test-pseudonymizer-secret-key")
    client = get_llm_client(LLMRole.RAPPORTEUR)

    try:
        agent = RapporteurAgent(
            llm_client=client,
            pseudonymizer=pseudonymizer,
            h3_approved=True,
        )
        report = await agent.generate(
            {
                "case_id": case_id,
                "case": {
                    "title": "Attaque Ransomware Serveur AD",
                    "description": "Exécution PowerShell malveillante observée.",
                },
                "facts": [
                    {
                        "title": "Exécution PowerShell encodée par svc_backup depuis 10.42.17.88",
                        "severity": "high",
                    }
                ],
                "invalid_finding_titles": ["Hypothèse rejetée non fondée"],
                "evidences": [{"original_name": "Security.evtx", "sha256": "a" * 64}],
                "observations": [{"tool_name": "parse_evtx", "summary": "Event 4688 PowerShell"}],
                "timeline": [
                    {
                        "timestamp_utc": "2026-11-24T02:14:25+00:00",
                        "summary": "Exécution PowerShell",
                    }
                ],
            }
        )
        assert report.metadata["mode"] == "external"
        section_keys = [section.key for section in report.sections]
        assert section_keys == list(CANONICAL_SECTION_KEYS)
        full_text = "\n".join(section.content for section in report.sections)
        assert "10.42.17.88" not in full_text
        assert "svc_backup" not in full_text
        assert "Hypothèse rejetée non fondée" not in full_text
    finally:
        await _close_if_supported(client)
