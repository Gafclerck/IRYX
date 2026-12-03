"""Unit tests for orchestrator Celery task execution, dispatcher, H1 replanning, and resilience."""

from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime
from typing import Any
from unittest.mock import patch

import pytest
from langgraph.checkpoint.memory import MemorySaver
from sqlalchemy.orm import Session

from iryx.ai.schemas import LLMResponse
from iryx.analytics.models import Finding, FindingSeverity, FindingStatus
from iryx.auth.schemas import UserCreate
from iryx.auth.services import UserService
from iryx.cases.models import Case
from iryx.cases.services import CaseService
from iryx.core.config import Settings
from iryx.core.exceptions import LLMServiceUnavailableException
from iryx.evidence.models import Evidence
from iryx.orchestrator.dispatcher import (
    CeleryInvestigationDispatcher,
    NoOpInvestigationDispatcher,
    get_investigation_dispatcher,
)
from iryx.orchestrator.graph import planner_node, set_runtime_context
from iryx.orchestrator.models import (
    InvestigationRun,
    InvestigationStatus,
    Phase,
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
)
from iryx.orchestrator.services import InvestigationService
from iryx.orchestrator.tasks import execute_investigation_step_in_session
from iryx.organizations.services import OrganizationService


class _RecordingDispatcher:
    """In-memory dispatcher double capturing dispatched steps."""

    def __init__(self, *, should_fail: bool = False) -> None:
        self.calls: list[tuple[uuid.UUID, uuid.UUID, uuid.UUID | None]] = []
        self.should_fail = should_fail

    def dispatch(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        user_id: uuid.UUID | None = None,
    ) -> None:
        if self.should_fail:
            raise RuntimeError("Broker unavailable")
        self.calls.append((case_id, run_id, user_id))


class _FailingLLMClient:
    """LLM client double always raising LLMServiceUnavailableException."""

    async def complete(self, messages: list[Any], **kwargs: Any) -> LLMResponse:
        raise LLMServiceUnavailableException("Service LLM indisponible")


class _SequentialPlannerLLMClient:
    """LLM client double returning distinct plans across replanning attempts."""

    def __init__(self, evidence_id: uuid.UUID) -> None:
        self.evidence_id = str(evidence_id)
        self.prompts: list[str] = []

    async def complete(self, messages: list[dict[str, Any]], **kwargs: Any) -> LLMResponse:
        self.prompts.append(str(messages[-1].get("content", "")))
        attempt = len(self.prompts)
        payload = {
            "summary": f"Plan itération {attempt}",
            "steps": [
                {
                    "step_id": 1,
                    "tool_name": "parse_evtx",
                    "target_evidence_id": self.evidence_id,
                    "parameters": {},
                    "rationale": f"Analyse forensique itération {attempt}",
                }
            ],
        }
        return LLMResponse(content=json.dumps(payload), model="stub-planner")


@pytest.fixture
def case_with_evidence(db_session: Session) -> dict[str, Any]:
    """Create user, org, case, and one sealed evidence."""
    suffix = uuid.uuid4().hex[:8]
    user = UserService(db_session).create_user(
        UserCreate(email=f"orch-{suffix}@iryx.local", password="Password123!")
    )
    org = OrganizationService(db_session).create_organization(
        name=f"Org {suffix}", creator_id=user.id
    )
    case = CaseService(db_session).create_case(
        org_id=org.id,
        title="Suspicious PowerShell Execution",
        description="Lateral movement investigation",
        creator_id=user.id,
    )
    evidence = Evidence(
        id=uuid.uuid4(),
        case_id=case.id,
        original_name="Security.evtx",
        file_size=4096,
        sha256="a" * 64,
        detected_type="application/x-ms-evtx",
    )
    db_session.add(evidence)
    db_session.commit()
    return {"user": user, "org": org, "case": case, "evidence": evidence}


def test_get_investigation_dispatcher_selects_by_environment() -> None:
    """Test mode selects NoOp dispatcher; runtime Docker modes select Celery dispatcher."""
    test_settings = Settings(secret_key="x" * 32, environment="test")
    dev_settings = Settings(secret_key="x" * 32, environment="development")
    prod_settings = Settings(
        secret_key="x" * 32,
        jwt_secret_key="y" * 32,
        environment="production",
    )

    assert isinstance(get_investigation_dispatcher(test_settings), NoOpInvestigationDispatcher)
    assert isinstance(get_investigation_dispatcher(dev_settings), CeleryInvestigationDispatcher)
    assert isinstance(get_investigation_dispatcher(prod_settings), CeleryInvestigationDispatcher)


def test_celery_dispatcher_enqueues_task_delay() -> None:
    """CeleryInvestigationDispatcher delegates to run_investigation_step.delay."""
    case_id = uuid.uuid4()
    run_id = uuid.uuid4()
    user_id = uuid.uuid4()

    with patch("iryx.orchestrator.tasks.run_investigation_step.delay") as mock_delay:
        CeleryInvestigationDispatcher().dispatch(case_id=case_id, run_id=run_id, user_id=user_id)

    mock_delay.assert_called_once_with(str(case_id), str(run_id), str(user_id))


def test_service_dispatches_on_start_and_gate_transitions(
    db_session: Session,
    case_with_evidence: dict[str, Any],
) -> None:
    """InvestigationService dispatches async progression on start and H1/H2/H3 approvals."""
    case: Case = case_with_evidence["case"]
    user = case_with_evidence["user"]
    evidence: Evidence = case_with_evidence["evidence"]
    dispatcher = _RecordingDispatcher()
    checkpointer = MemorySaver()
    service = InvestigationService(db=db_session, checkpointer=checkpointer, dispatcher=dispatcher)

    # 1. start_investigation dispatches initial triage -> planner -> H1
    run = service.start_investigation(case.id)
    assert len(dispatcher.calls) == 1
    assert dispatcher.calls[0] == (case.id, run.id, None)

    # Prepare paused H1 state with plan
    service.save_validated_plan(
        case_id=case.id,
        run_id=run.id,
        plan={
            "summary": "Plan initial",
            "steps": [
                {
                    "step_id": 1,
                    "tool_name": "parse_evtx",
                    "target_evidence_id": str(evidence.id),
                    "parameters": {},
                    "rationale": "Analyse EVTX",
                }
            ],
        },
    )
    service.pause_at_gate_h1(case_id=case.id, run_id=run.id)

    # 2. H1 reject with return_to_planner dispatches replanning
    service.arbitrate_gate_h1(
        case_id=case.id,
        run_id=run.id,
        decision_request=H1DecisionRequest(
            decision=H1Decision.REJECT,
            feedback="Préciser l'analyse",
            return_to_planner=True,
        ),
        user_id=user.id,
    )
    assert len(dispatcher.calls) == 2

    # 3. H1 approve dispatches executor
    service.save_validated_plan(
        case_id=case.id,
        run_id=run.id,
        plan={
            "summary": "Plan révisé",
            "steps": [
                {
                    "step_id": 1,
                    "tool_name": "parse_evtx",
                    "target_evidence_id": str(evidence.id),
                    "parameters": {},
                    "rationale": "Analyse EVTX ciblée",
                }
            ],
        },
    )
    service.pause_at_gate_h1(case_id=case.id, run_id=run.id)
    service.arbitrate_gate_h1(
        case_id=case.id,
        run_id=run.id,
        decision_request=H1DecisionRequest(decision=H1Decision.APPROVE),
        user_id=user.id,
    )
    assert len(dispatcher.calls) == 3

    # 4. H2 proceed dispatches gate_h3
    service.pause_at_gate_h2(case_id=case.id, run_id=run.id)
    db_session.add(
        Finding(
            case_id=case.id,
            title="Constat validé",
            severity=FindingSeverity.HIGH,
            status=FindingStatus.VALIDATED,
        )
    )
    db_session.commit()
    service.arbitrate_gate_h2(
        case_id=case.id,
        run_id=run.id,
        decision_request=H2DecisionRequest(decision=H2Decision.PROCEED),
        user_id=user.id,
    )
    assert len(dispatcher.calls) == 4

    # 5. H3 reject (local report) dispatches reporting
    service.pause_at_gate_h3(case_id=case.id, run_id=run.id)
    service.arbitrate_gate_h3(
        case_id=case.id,
        run_id=run.id,
        decision_request=H3DecisionRequest(decision=H3Decision.REJECT),
        user_id=user.id,
    )
    assert len(dispatcher.calls) == 5


def test_dispatch_failure_marks_run_failed(
    db_session: Session,
    case_with_evidence: dict[str, Any],
) -> None:
    """If Celery broker publish fails, run transitions to FAILED instead of hanging."""
    case: Case = case_with_evidence["case"]
    service = InvestigationService(
        db=db_session,
        checkpointer=MemorySaver(),
        dispatcher=_RecordingDispatcher(should_fail=True),
    )

    run = service.start_investigation(case.id)
    assert run.status == InvestigationStatus.FAILED
    assert run.error_count == 1


def test_planner_node_catches_llm_unavailable_as_failed_state() -> None:
    """planner_node converts LLMServiceUnavailableException into a failed graph state."""
    set_runtime_context({"llm_client": _FailingLLMClient()})
    try:
        result = planner_node(
            {
                "case_id": str(uuid.uuid4()),
                "run_id": str(uuid.uuid4()),
                "evidences": [
                    {
                        "id": str(uuid.uuid4()),
                        "original_name": "Security.evtx",
                        "file_size": 1024,
                        "detected_type": "application/x-ms-evtx",
                        "sha256": "a" * 64,
                    }
                ],
                "context": {},
            }
        )
    finally:
        set_runtime_context({})

    assert result["status"] == "failed"
    assert result["current_phase"] == "planner"
    assert result["plan"] is None
    assert result["errors"]


def test_h1_replanification_clears_old_plan_and_passes_feedback(
    db_session: Session,
    case_with_evidence: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Rejecting H1 with return_to_planner clears stale plan and invokes PlannerAgent again."""
    case: Case = case_with_evidence["case"]
    user = case_with_evidence["user"]
    evidence: Evidence = case_with_evidence["evidence"]
    checkpointer = MemorySaver()
    llm_client = _SequentialPlannerLLMClient(evidence.id)
    monkeypatch.setattr("iryx.orchestrator.planner.get_llm_client", lambda role: llm_client)

    service = InvestigationService(db=db_session, checkpointer=checkpointer)
    run = service.start_investigation(case.id)

    # First plan pass
    first = service.resume_investigation(case_id=case.id, run_id=run.id, user_id=user.id)
    assert first.status == InvestigationStatus.PAUSED
    assert first.current_phase == PhaseName.WAITING_H1
    assert first.validated_plan is not None
    assert first.validated_plan["summary"] == "Plan itération 1"

    # Reject H1 with replan feedback
    rejected = service.arbitrate_gate_h1(
        case_id=case.id,
        run_id=run.id,
        decision_request=H1DecisionRequest(
            decision=H1Decision.REJECT,
            feedback="Cibler uniquement les événements 4624",
            return_to_planner=True,
        ),
        user_id=user.id,
    )
    assert rejected.status == InvestigationStatus.RUNNING
    assert rejected.current_phase == PhaseName.PLANNER
    assert rejected.validated_plan is None

    # Second plan pass must invoke PlannerAgent again with analyst feedback
    second = service.resume_investigation(case_id=case.id, run_id=run.id, user_id=user.id)
    assert len(llm_client.prompts) == 2
    assert "Cibler uniquement les événements 4624" in llm_client.prompts[1]
    assert second.status == InvestigationStatus.PAUSED
    assert second.current_phase == PhaseName.WAITING_H1
    assert second.validated_plan is not None
    assert second.validated_plan["summary"] == "Plan itération 2"


def test_execute_investigation_step_in_session_idempotence_and_error_handling(
    db_session: Session,
    case_with_evidence: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Task wrapper skips non-active runs and marks FAILED if resume raises unexpectedly."""
    case: Case = case_with_evidence["case"]
    now = datetime.now(UTC)
    run = InvestigationRun(
        id=uuid.uuid4(),
        case_id=case.id,
        status=InvestigationStatus.PAUSED,
        current_phase=PhaseName.WAITING_H1,
        started_at=now,
        updated_at=now,
    )
    db_session.add(run)
    db_session.add(
        Phase(
            id=uuid.uuid4(),
            investigation_run_id=run.id,
            phase_name=PhaseName.GATE_H1,
            status=PhaseStatus.ACTIVE,
            started_at=now,
        )
    )
    db_session.commit()

    class _NoCloseSessionProxy:
        def __init__(self, inner: Session) -> None:
            self._inner = inner

        def __getattr__(self, name: str) -> Any:
            return getattr(self._inner, name)

        def close(self) -> None:
            return None

    monkeypatch.setattr(
        "iryx.orchestrator.tasks.SessionLocal",
        lambda: _NoCloseSessionProxy(db_session),
    )

    # 1. PAUSED run is skipped idempotently
    skipped = execute_investigation_step_in_session(str(case.id), str(run.id))
    assert skipped["skipped"] is True

    # 2. RUNNING run encountering unhandled exception transitions to FAILED
    run.status = InvestigationStatus.RUNNING
    run.current_phase = PhaseName.TRIAGE
    db_session.commit()

    monkeypatch.setattr(
        InvestigationService,
        "resume_investigation",
        lambda *args, **kwargs: (_ for _ in ()).throw(RuntimeError("boom")),
    )
    failed = execute_investigation_step_in_session(str(case.id), str(run.id))
    assert failed["status"] == "failed"

    db_session.refresh(run)
    assert run.status == InvestigationStatus.FAILED
    assert run.error_count == 1

    # Active phase must also be atomically closed as FAILED (no stale "EN COURS" card)
    from sqlalchemy import select

    phases = list(
        db_session.scalars(select(Phase).where(Phase.investigation_run_id == run.id)).all()
    )
    assert all(p.status == PhaseStatus.FAILED for p in phases)
    assert phases[0].completed_at is not None
    assert "boom" in (phases[0].error_message or "")
