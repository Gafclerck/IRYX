"""Regression tests for state-machine routing, gates, telemetry, and disk SHA-256 checks."""

from __future__ import annotations

import hashlib
import json
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from langgraph.checkpoint.memory import MemorySaver
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from iryx.ai.schemas import LLMResponse, LLMRole
from iryx.analytics.models import Finding
from iryx.analytics.schemas import FindingReview
from iryx.analytics.services import FindingService
from iryx.auth.models import User
from iryx.auth.schemas import UserCreate
from iryx.auth.services import UserService
from iryx.cases.models import Case
from iryx.cases.services import CaseService
from iryx.core.config import Settings
from iryx.core.security import create_access_token
from iryx.evidence.models import Evidence, IngestionRun, IngestionStatus
from iryx.gateway.base import BaseTool, ToolExecutionContext, ToolExecutionResult
from iryx.gateway.models import ToolExecutionStatus
from iryx.gateway.registry import ToolRegistry
from iryx.gateway.runner import ToolRunner
from iryx.main import app
from iryx.orchestrator.checkpointer import get_checkpointer_dependency
from iryx.orchestrator.executor import ExecutorAgent
from iryx.orchestrator.graph import set_runtime_context
from iryx.orchestrator.models import (
    InvestigationRun,
    InvestigationStatus,
    PhaseName,
    PhaseStatus,
)
from iryx.orchestrator.schemas import (
    H1Decision,
    H1DecisionRequest,
    H2Decision,
    H2DecisionRequest,
    H3Decision,
    H3DecisionRequest,
    InvestigationPlan,
    InvestigationPlanStep,
    InvestigationRunOut,
)
from iryx.orchestrator.services import InvestigationService
from iryx.organizations.services import OrganizationService
from iryx.reporting.models import Report


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(data={"sub": str(user.id), "email": user.email})
    return {"Authorization": f"Bearer {token}"}


class _NoOpDispatcher:
    def dispatch(self, *args: Any, **kwargs: Any) -> None:
        return None


class _ProbeParams(BaseModel):
    evidence_id: str | uuid.UUID | None = None


class _CountingProbeTool(BaseTool):
    name = "parse_evtx"
    version = "1.0.0"
    description = "Probe tool counting invocations."
    timeout_seconds = 10
    parameters_schema = _ProbeParams

    def __init__(self, counter: list[int]) -> None:
        super().__init__()
        self.counter = counter

    async def execute(
        self, params: _ProbeParams, context: ToolExecutionContext
    ) -> ToolExecutionResult:
        self.counter[0] += 1
        return ToolExecutionResult(
            raw_output={"events": [{"id": 4624}]},
            observations=[
                {
                    "source_id": context.evidence_id,
                    "timestamp_utc": datetime(2026, 11, 20, 9, 0, 0, tzinfo=UTC),
                    "source_location": "record_id:1",
                    "normalized_content": {"event_id": 4624, "account": "admin"},
                }
            ],
            duration_ms=12,
            status=ToolExecutionStatus.SUCCESS,
        )


class _StubLLMRouter:
    """Deterministic stub returning role-specific responses and counting calls."""

    def __init__(self, evidence_id: uuid.UUID) -> None:
        self.evidence_id = str(evidence_id)
        self.calls: dict[str, int] = {"planner": 0, "analyst": 0, "rapporteur": 0}
        self.role = LLMRole.RAPPORTEUR
        self.timeout = 30.0
        self.max_retries = 0

    def for_role(self, role: LLMRole) -> _StubLLMRouter:
        return self

    async def complete(
        self, messages: list[dict[str, Any]], role: LLMRole | None = None, **kwargs: Any
    ) -> LLMResponse:
        system_msg = str(messages[0].get("content", "")) if messages else ""
        if "PlannerAgent" in system_msg:
            self.calls["planner"] += 1
            return LLMResponse(
                content=json.dumps(
                    {
                        "summary": "Analyse ciblée EVTX",
                        "steps": [
                            {
                                "step_id": 1,
                                "tool_name": "parse_evtx",
                                "target_evidence_id": self.evidence_id,
                                "parameters": {},
                                "rationale": "Inspection des journaux EVTX",
                            }
                        ],
                    }
                ),
                model="stub-planner",
            )
        if "AnalystAgent" in system_msg:
            self.calls["analyst"] += 1
            # Extract first observation_id and tool_execution_id from prompt
            user_msg = str(messages[-1].get("content", ""))
            obs_id = None
            exec_id = None
            for line in user_msg.splitlines():
                if line.startswith("- ID: "):
                    obs_id = line.split("- ID: ", 1)[1].strip()
                elif line.startswith("- Tool Execution ID: ") and obs_id:
                    exec_id = line.split("- Tool Execution ID: ", 1)[1].strip()
                    break
            return LLMResponse(
                content=json.dumps(
                    {
                        "summary": "Activité suspecte détectée",
                        "findings": [
                            {
                                "title": "Ouverture de session suspecte",
                                "severity": "high",
                                "confidence": "high",
                                "finding_type": "fact",
                                "observation_refs": [obs_id],
                                "tool_execution_refs": [exec_id],
                            }
                        ],
                    }
                ),
                model="stub-analyst",
            )

        self.calls["rapporteur"] += 1
        return LLMResponse(
            content=json.dumps(
                {
                    "resume_managerial": "Synthèse exécutable.",
                    "perimetre": "Périmètre analysé.",
                    "methodologie": "Méthodologie déterministe.",
                    "chaine_des_preuves": "Chaîne intégrité vérifiée.",
                    "observations": "Observations corrélées.",
                    "constats_valides": "- [high] Ouverture de session suspecte",
                    "chronologie": "Chronologie UTC vérifiée.",
                    "limites": "Aucune limite bloquante.",
                }
            ),
            model="stub-rapporteur",
        )


@pytest.fixture
def case_setup(db_session: Session, tmp_path: Path) -> dict[str, Any]:
    user_svc = UserService(db_session)
    org_svc = OrganizationService(db_session)
    case_svc = CaseService(db_session)

    analyst = user_svc.create_user(
        UserCreate(email=f"analyst-{uuid.uuid4().hex[:6]}@iryx.local", password="Password123!")
    )
    org = org_svc.create_organization(name=f"Org {uuid.uuid4().hex[:6]}", creator_id=analyst.id)
    case = case_svc.create_case(
        org_id=org.id,
        title="Ransomware Serveur AD",
        description="Incident critique AD",
        creator_id=analyst.id,
    )

    payload = b"ElfFile\x00" + b"\x00" * 4088
    sha = hashlib.sha256(payload).hexdigest()
    staging_dir = tmp_path / "staging"
    storage_dir = tmp_path / "storage"
    staging_dir.mkdir(parents=True, exist_ok=True)
    storage_dir.mkdir(parents=True, exist_ok=True)

    ev = Evidence(
        id=uuid.uuid4(),
        case_id=case.id,
        original_name="Security.evtx",
        file_size=len(payload),
        detected_type="application/x-ms-evtx",
        sha256=sha,
        imported_by=analyst.id,
    )
    db_session.add(ev)
    db_session.flush()

    ev_path = staging_dir / f"{ev.id}.bin"
    ev_path.write_bytes(payload)
    db_session.add(
        IngestionRun(
            evidence_id=ev.id,
            status=IngestionStatus.COMPLETED,
            progress=100,
            completed_at=datetime.now(UTC),
        )
    )
    db_session.commit()

    return {
        "analyst": analyst,
        "case": case,
        "evidence": ev,
        "evidence_path": ev_path,
        "settings": Settings(
            secret_key="test-secret-key-for-unit-testing-32-chars-min",
            evidence_staging_path=str(staging_dir),
            evidence_storage_path=str(storage_dir),
        ),
    }


@pytest.mark.parametrize(
    "waiting_phase",
    [PhaseName.WAITING_H1, PhaseName.WAITING_H2, PhaseName.WAITING_H3],
)
def test_api_resume_refuses_undecided_waiting_gates_409(
    db_session: Session,
    case_setup: dict[str, Any],
    waiting_phase: PhaseName,
) -> None:
    """POST /resume must return HTTP 409 GATE_ACTION_REQUIRED when waiting at any human gate."""
    case: Case = case_setup["case"]
    analyst: User = case_setup["analyst"]
    now = datetime.now(UTC)
    run = InvestigationRun(
        id=uuid.uuid4(),
        case_id=case.id,
        status=InvestigationStatus.PAUSED,
        current_phase=waiting_phase,
        started_at=now,
        updated_at=now,
    )
    db_session.add(run)
    db_session.commit()

    checkpointer = MemorySaver()
    app.dependency_overrides[get_checkpointer_dependency] = lambda: checkpointer
    try:
        resp = TestClient(app).post(
            f"/api/v1/cases/{case.id}/investigations/{run.id}/resume",
            headers=_auth_header(analyst),
        )
    finally:
        app.dependency_overrides.pop(get_checkpointer_dependency, None)

    assert resp.status_code == 409
    assert resp.json()["error"]["code"] == "GATE_ACTION_REQUIRED"


def test_full_h1_h2_h3_lifecycle_no_duplicate_execution_and_completes(
    db_session: Session,
    case_setup: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify full chain creates distinct phases, avoids duplicates, and completes cleanly."""
    case: Case = case_setup["case"]
    analyst: User = case_setup["analyst"]
    evidence: Evidence = case_setup["evidence"]
    settings: Settings = case_setup["settings"]

    tool_calls = [0]
    probe_reg = ToolRegistry(enforce_whitelist=False)
    probe_reg.register(_CountingProbeTool(tool_calls))
    llm_stub = _StubLLMRouter(evidence.id)
    checkpointer = MemorySaver()

    service = InvestigationService(
        db=db_session,
        checkpointer=checkpointer,
        dispatcher=_NoOpDispatcher(),
    )

    monkeypatch.setattr("iryx.orchestrator.planner.get_llm_client", lambda role: llm_stub)
    monkeypatch.setattr("iryx.orchestrator.analyst.get_llm_client", lambda role: llm_stub)
    monkeypatch.setattr("iryx.orchestrator.graph.get_llm_client", lambda role: llm_stub)
    monkeypatch.setattr("iryx.gateway.registry.get_tool_registry", lambda: probe_reg)

    with patch("iryx.core.config.get_settings", return_value=settings):
        run = service.start_investigation(case.id)

        # Pass 1: triage -> planner -> waiting_h1
        set_runtime_context(
            {
                "db": db_session,
                "llm_client": llm_stub,
                "tool_registry": probe_reg,
                "tool_runner": ToolRunner(db=db_session, registry=probe_reg),
            }
        )
        run = service.resume_investigation(case.id, run.id, user_id=analyst.id)
        assert run.status == InvestigationStatus.PAUSED
        assert run.current_phase == PhaseName.WAITING_H1
        run_out = InvestigationRunOut.model_validate(run)
        assert run_out.pause_reason and "H1" in run_out.pause_reason

        phase_names_h1 = [p.phase_name for p in run.phases]
        assert "triage" in phase_names_h1
        assert "planner" in phase_names_h1
        assert "gate_h1" in phase_names_h1
        assert "waiting_h1" not in phase_names_h1

        # Pass 2: approve H1 -> executor -> analyst -> verifier -> waiting_h2
        service.arbitrate_gate_h1(
            case.id,
            run.id,
            H1DecisionRequest(decision=H1Decision.APPROVE),
            user_id=analyst.id,
        )
        # Re-seed custom registry/runner in resume_investigation via monkeypatch
        monkeypatch.setattr(
            "iryx.gateway.runner.ToolRunner.__init__",
            lambda self, db=None, registry=None: (
                setattr(self, "db", db) or setattr(self, "registry", probe_reg)
            ),
        )
        run = service.resume_investigation(case.id, run.id, user_id=analyst.id)
        assert run.status == InvestigationStatus.PAUSED
        assert run.current_phase == PhaseName.WAITING_H2
        assert tool_calls[0] == 1
        assert llm_stub.calls["analyst"] == 1

        phase_names_h2 = [p.phase_name for p in run.phases]
        expected_h2_phases = (
            "triage",
            "planner",
            "gate_h1",
            "executor",
            "analyst",
            "verifier",
            "gate_h2",
        )
        for expected in expected_h2_phases:
            assert expected in phase_names_h2
        assert "waiting_h2" not in phase_names_h2

        # Validate generated finding & arbitrate H2 -> waiting_h3 (no Executor/Analyst re-run)
        findings = list(db_session.scalars(select(Finding).where(Finding.case_id == case.id)))
        assert len(findings) == 1
        FindingService(db_session).review_finding(
            case.id,
            findings[0].id,
            FindingReview(action="validate"),
            user_id=analyst.id,
        )
        service.arbitrate_gate_h2(
            case.id,
            run.id,
            H2DecisionRequest(decision=H2Decision.PROCEED),
            user_id=analyst.id,
        )
        run = service.resume_investigation(case.id, run.id, user_id=analyst.id)
        assert run.status == InvestigationStatus.PAUSED
        assert run.current_phase == PhaseName.WAITING_H3
        assert tool_calls[0] == 1
        assert llm_stub.calls["analyst"] == 1

        # Pass 4: approve H3 WITHOUT calling /anonymized-preview first -> reporting -> COMPLETED
        service.arbitrate_gate_h3(
            case.id,
            run.id,
            H3DecisionRequest(decision=H3Decision.APPROVE),
            user_id=analyst.id,
        )
        run = service.resume_investigation(case.id, run.id, user_id=analyst.id)
        assert run.status == InvestigationStatus.COMPLETED
        assert run.current_phase == PhaseName.REPORTING
        assert tool_calls[0] == 1
        assert llm_stub.calls["analyst"] == 1
        assert llm_stub.calls["rapporteur"] == 1
        reporting_phases = [p for p in run.phases if p.phase_name == PhaseName.REPORTING]
        assert reporting_phases and reporting_phases[-1].status == PhaseStatus.COMPLETED
        reports = list(db_session.scalars(select(Report).where(Report.case_id == case.id)))
        assert len(reports) == 2


@pytest.mark.asyncio
async def test_executor_rejects_tampered_file_on_disk_via_sha256(
    db_session: Session,
    case_setup: dict[str, Any],
) -> None:
    """ExecutorAgent must verify disk SHA-256 and refuse altered files before running tool."""
    case: Case = case_setup["case"]
    evidence: Evidence = case_setup["evidence"]
    ev_path: Path = case_setup["evidence_path"]
    settings: Settings = case_setup["settings"]

    # Alter file on disk while leaving DB sha256 untouched
    ev_path.write_bytes(b"TAMPERED_CONTENT")

    tool_calls = [0]
    probe_reg = ToolRegistry(enforce_whitelist=False)
    probe_reg.register(_CountingProbeTool(tool_calls))

    agent = ExecutorAgent(
        tool_runner=ToolRunner(db=db_session, registry=probe_reg),
        tool_registry=probe_reg,
        db=db_session,
    )
    plan = InvestigationPlan(
        summary="Vérification intégrité disque",
        steps=[
            InvestigationPlanStep(
                step_id=1,
                tool_name="parse_evtx",
                target_evidence_id=evidence.id,
                parameters={},
                rationale="Doit détecter l'altération disque",
            )
        ],
    )

    with patch("iryx.core.config.get_settings", return_value=settings):
        result = await agent.execute(plan=plan, case_id=case.id, db=db_session)

    assert tool_calls[0] == 0
    assert result.executed_steps_count == 0
    assert result.error_count == 1
    assert any("Altération détectée" in msg or "Troncature" in msg for msg in result.errors)
