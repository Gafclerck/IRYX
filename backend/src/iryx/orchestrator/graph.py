"""LangGraph state graph initialization and compilation for digital forensics investigation."""

import contextlib
import contextvars
import logging
import time
import uuid
from datetime import UTC, datetime
from typing import Any

from langgraph.graph import END, START, StateGraph
from langgraph.graph.state import CompiledStateGraph
from sqlalchemy import select
from sqlalchemy.orm import Session

from iryx.ai.ports import LLMClientPort
from iryx.ai.registry import get_llm_client
from iryx.ai.schemas import LLMRole
from iryx.orchestrator.state import InvestigationState
from iryx.reporting.verdicts import verdict_flag

logger = logging.getLogger("iryx.orchestrator.graph")

_runtime_context: contextvars.ContextVar[dict[str, Any] | None] = contextvars.ContextVar(
    "_runtime_context", default=None
)

_ENTRY_ROUTE_MAP: dict[str, str] = {
    "triage": "triage",
    "planner": "planner",
    "planning": "planner",
    "gate_h1": "gate_h1",
    "waiting_h1": "gate_h1",
    "executor": "executor",
    "execution": "executor",
    "analyst": "analyst",
    "analysis": "analyst",
    "verifier": "verifier",
    "verification": "verifier",
    "gate_h2": "gate_h2",
    "waiting_h2": "gate_h2",
    "gate_h3": "gate_h3",
    "waiting_h3": "gate_h3",
    "pseudonymization": "gate_h3",
    "reporting": "reporting",
}


def _utc(dt: datetime) -> datetime:
    """Normalize naive datetimes (e.g. SQLite) to timezone-aware UTC."""
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt


def _sync_phase_start(
    db: Any,
    run_id: Any,
    phase_name: str,
    *,
    message: str | None = None,
) -> None:
    """Persist real-time start of a node phase in DB without altering isolated test mocks."""
    if not isinstance(db, Session) or not run_id:
        return
    try:
        run_uuid = uuid.UUID(str(run_id))
    except (ValueError, TypeError):
        return

    try:
        from iryx.orchestrator.models import InvestigationRun, Phase, PhaseStatus

        run = db.get(InvestigationRun, run_uuid)
        if run is None:
            return
        now = datetime.now(UTC)
        active_phases = list(
            db.scalars(
                select(Phase)
                .where(
                    Phase.investigation_run_id == run_uuid,
                    Phase.status == PhaseStatus.ACTIVE,
                )
                .order_by(Phase.started_at.desc())
            ).all()
        )
        matching_active = None
        for active in active_phases:
            if active.phase_name == phase_name and matching_active is None:
                matching_active = active
            else:
                active.status = PhaseStatus.COMPLETED
                active.completed_at = now
                if active.progress is None:
                    active.progress = 100
                if active.duration_ms is None:
                    active.duration_ms = max(
                        0, int((now - _utc(active.started_at)).total_seconds() * 1000)
                    )

        if matching_active is not None:
            if message:
                matching_active.last_message = message[:512]
        else:
            db.add(
                Phase(
                    id=uuid.uuid4(),
                    investigation_run_id=run_uuid,
                    phase_name=phase_name,
                    status=PhaseStatus.ACTIVE,
                    progress=0,
                    last_message=message[:512] if message else None,
                    started_at=now,
                )
            )
        run.current_phase = phase_name
        run.updated_at = now
        db.commit()
    except Exception as exc:
        logger.debug("Could not sync phase start '%s': %s", phase_name, exc)
        with contextlib.suppress(Exception):
            db.rollback()


def _sync_phase_progress(
    db: Any,
    run_id: Any,
    phase_name: str,
    *,
    progress: int,
    message: str | None = None,
) -> None:
    """Persist intermediate heartbeat progress and status message on an active phase."""
    if not isinstance(db, Session) or not run_id:
        return
    try:
        run_uuid = uuid.UUID(str(run_id))
    except (ValueError, TypeError):
        return

    try:
        from iryx.orchestrator.models import InvestigationRun, Phase, PhaseStatus

        active = db.scalar(
            select(Phase)
            .where(
                Phase.investigation_run_id == run_uuid,
                Phase.phase_name == phase_name,
                Phase.status == PhaseStatus.ACTIVE,
            )
            .order_by(Phase.started_at.desc())
        )
        if active is None:
            return
        now = datetime.now(UTC)
        active.progress = max(0, min(100, int(progress)))
        if message is not None:
            active.last_message = message[:512]
        run = db.get(InvestigationRun, run_uuid)
        if run is not None:
            run.updated_at = now
        db.commit()
    except Exception as exc:
        logger.debug("Could not sync phase progress '%s': %s", phase_name, exc)
        with contextlib.suppress(Exception):
            db.rollback()


def _sync_phase_end(
    db: Any,
    run_id: Any,
    phase_name: str,
    *,
    failed: bool = False,
    paused: bool = False,
    progress: int | None = None,
    message: str | None = None,
    error_message: str | None = None,
    duration_ms: int | None = None,
) -> None:
    """Persist real-time completion or failure telemetry of a node phase in DB."""
    if not isinstance(db, Session) or not run_id:
        return
    try:
        run_uuid = uuid.UUID(str(run_id))
    except (ValueError, TypeError):
        return

    try:
        from iryx.orchestrator.models import Phase, PhaseStatus

        target = db.scalar(
            select(Phase)
            .where(
                Phase.investigation_run_id == run_uuid,
                Phase.phase_name == phase_name,
                Phase.status == PhaseStatus.ACTIVE,
            )
            .order_by(Phase.started_at.desc())
        )
        already_closed = False
        if target is None:
            # Fallback: enrich the latest phase row if just closed by service transition
            target = db.scalar(
                select(Phase)
                .where(
                    Phase.investigation_run_id == run_uuid,
                    Phase.phase_name == phase_name,
                )
                .order_by(Phase.started_at.desc())
            )
            if target is None:
                return
            already_closed = True

        now = datetime.now(UTC)
        if message is not None:
            target.last_message = message[:512]
        if error_message is not None:
            target.error_message = error_message[:2000]
        if paused:
            if progress is not None:
                target.progress = progress
        elif already_closed:
            if failed:
                target.status = PhaseStatus.FAILED
                target.progress = 0
            elif progress is not None:
                target.progress = progress
            if duration_ms is not None:
                target.duration_ms = duration_ms
        else:
            target.status = PhaseStatus.FAILED if failed else PhaseStatus.COMPLETED
            target.completed_at = now
            target.progress = progress if progress is not None else (0 if failed else 100)
            target.duration_ms = (
                duration_ms
                if duration_ms is not None
                else max(0, int((now - _utc(target.started_at)).total_seconds() * 1000))
            )
        db.commit()
    except Exception as exc:
        logger.debug("Could not sync phase end '%s': %s", phase_name, exc)
        with contextlib.suppress(Exception):
            db.rollback()


def _with_clear_resume_target(state: InvestigationState, update: dict[str, Any]) -> dict[str, Any]:
    """Clear resume_target once the targeted node runs without altering baseline dicts."""
    if state.get("resume_target") is not None:
        update["resume_target"] = None
    return update


def set_runtime_context(ctx: dict[str, Any]) -> None:
    """Set transient runtime dependencies (e.g. db, tool_runner) for graph nodes."""
    _runtime_context.set(ctx)


def get_runtime_context() -> dict[str, Any]:
    """Retrieve transient runtime dependencies."""
    return _runtime_context.get() or {}


def _sanitize_context(ctx: dict[str, Any]) -> dict[str, Any]:
    """Strip non-serializable runtime objects so checkpointers can serialize state."""
    non_serializable_keys = {
        "db",
        "tool_registry",
        "tool_runner",
        "llm_client",
        "pseudonymizer",
    }
    return {k: v for k, v in ctx.items() if k not in non_serializable_keys}


# 9 Required Nodes:
# triage, planner, gate_h1, executor, analyst, verifier, gate_h2, gate_h3, reporting


def triage_node(state: InvestigationState) -> dict[str, Any]:
    """Triage phase: initial qualification of evidence and incident scope."""
    runtime_ctx = get_runtime_context()
    context = dict(state.get("context") or {})
    db = context.get("db") or runtime_ctx.get("db")
    run_id = state.get("run_id")

    logger.info(
        "Entering triage node",
        extra={
            "context": {
                "case_id": str(state.get("case_id")) if state.get("case_id") else None,
                "run_id": str(run_id) if run_id else None,
            }
        },
    )
    _sync_phase_start(db, run_id, "triage", message="Qualification initiale des preuves...")
    _sync_phase_end(db, run_id, "triage", message="Qualification initiale terminée.")
    return _with_clear_resume_target(state, {"current_phase": "triage"})


def _resolve_case_description(db: Any, case_id: Any) -> str:
    """Best-effort lookup of case title/description when incident_description is absent."""
    if db is None or not case_id:
        return ""
    try:
        from iryx.cases.models import Case

        case_uuid = uuid.UUID(str(case_id))
        case_obj = db.get(Case, case_uuid)
        if case_obj is None:
            return ""
        parts = [
            str(getattr(case_obj, "title", "") or "").strip(),
            str(getattr(case_obj, "description", "") or "").strip(),
        ]
        return "\n".join(part for part in parts if part)
    except Exception:
        return ""


def planner_node(state: InvestigationState) -> dict[str, Any]:
    """Planner phase: proposes a bounded investigation plan (Story 5.3)."""
    from iryx.core.exceptions import InvalidPlanException, LLMServiceUnavailableException
    from iryx.orchestrator.planner import PlannerAgent
    from iryx.orchestrator.schemas import InvestigationPlan

    runtime_ctx = get_runtime_context()
    context = dict(state.get("context") or {})
    llm_client: LLMClientPort | None = context.get("llm_client") or runtime_ctx.get("llm_client")
    tool_registry = context.get("tool_registry") or runtime_ctx.get("tool_registry")
    db = context.get("db") or runtime_ctx.get("db")

    run_id = state.get("run_id")
    _sync_phase_start(db, run_id, "planner", message="Élaboration du plan d'investigation...")

    # If plan is already provided in state, validate against InvestigationPlan
    if state.get("plan") is not None:
        try:
            validated = InvestigationPlan.model_validate(state["plan"])
            _sync_phase_end(
                db,
                run_id,
                "planner",
                message=f"Plan pré-chargé validé ({len(validated.steps)} étape(s)).",
            )
            return _with_clear_resume_target(
                state,
                {
                    "current_phase": "gate_h1",
                    "status": state.get("status", "running"),
                    "plan": validated.model_dump(mode="json"),
                },
            )
        except Exception as exc:
            _sync_phase_end(db, run_id, "planner", failed=True, error_message=str(exc))
            return _with_clear_resume_target(
                state,
                {
                    "current_phase": "planner",
                    "status": "failed",
                    "plan": None,
                    "errors": [str(exc)],
                },
            )

    evidences = state.get("evidences") or context.get("evidences")
    case_id = state.get("case_id")

    logger.info(
        "Entering planner node",
        extra={
            "context": {
                "case_id": str(case_id) if case_id else None,
                "run_id": str(run_id) if run_id else None,
            }
        },
    )

    agent = PlannerAgent(
        llm_client=llm_client,
        tool_registry=tool_registry,
        db=db,
    )

    replan_feedback = context.get("replan_feedback")
    base_desc = context.get("incident_description") or state.get("incident_description") or ""
    if not base_desc.strip():
        base_desc = _resolve_case_description(db, case_id)
    if replan_feedback:
        incident_desc = f"{base_desc}\nFeedback analyste : {replan_feedback}".strip()
    else:
        incident_desc = base_desc

    try:
        result = agent.plan_sync(
            evidences=evidences,
            case_id=case_id,
            run_id=run_id,
            incident_description=incident_desc,
            db=db,
        )
    except (InvalidPlanException, LLMServiceUnavailableException, Exception) as exc:
        logger.error(
            "Planner node failed (%s): %s",
            type(exc).__name__,
            exc,
            extra={
                "context": {
                    "case_id": str(case_id) if case_id else None,
                    "run_id": str(run_id) if run_id else None,
                    "phase": "planner",
                }
            },
            exc_info=True,
        )
        _sync_phase_end(db, run_id, "planner", failed=True, error_message=str(exc))
        return _with_clear_resume_target(
            state,
            {
                "current_phase": "planner",
                "status": "failed",
                "plan": None,
                "errors": [str(exc)],
                "context": _sanitize_context(context),
            },
        )

    if result.status == "paused" or result.plan is None:
        notification = (
            result.notification or "Aucune matière analysable : attente de preuves scellées."
        )
        _sync_phase_end(
            db,
            run_id,
            "planner",
            paused=True,
            progress=0,
            message=notification,
        )
        return _with_clear_resume_target(
            state,
            {
                "current_phase": "planner",
                "status": "paused",
                "plan": None,
                "context": _sanitize_context({**context, "notification": notification}),
            },
        )

    plan_dict = result.plan.model_dump(mode="json")
    steps_count = len(plan_dict.get("steps", []))
    _sync_phase_end(
        db,
        run_id,
        "planner",
        message=f"Plan proposé ({steps_count} étape(s)) en attente de validation H1.",
    )
    logger.info(
        "Planner node completed; transitioning to gate_h1",
        extra={
            "context": {
                "case_id": str(case_id) if case_id else None,
                "run_id": str(run_id) if run_id else None,
                "steps_count": steps_count,
            }
        },
    )
    return _with_clear_resume_target(
        state,
        {
            "current_phase": "gate_h1",
            "status": "running",
            "plan": plan_dict,
            "context": _sanitize_context(context),
        },
    )


def route_planner(state: InvestigationState) -> str:
    """Conditional edge from planner: halt execution if paused or failed, else gate_h1."""
    if state.get("status") in ("paused", "failed"):
        return END
    return "gate_h1"


def gate_h1_node(state: InvestigationState) -> dict[str, Any]:
    """Human Gate H1: analyst reviews and arbitrates the proposed plan.

    Automatically suspends execution awaiting analyst arbitration (status: paused,
    current_phase: waiting_h1). When h1_approved is True, unblocks execution towards
    the executor node.
    """
    context = dict(state.get("context") or {})

    if state.get("h1_approved"):
        return _with_clear_resume_target(
            state,
            {
                "current_phase": "gate_h1",
                "status": "running",
                "h1_approved": True,
            },
        )
    if state.get("h1_rejected"):
        if state.get("return_to_planner"):
            feedback = (
                state.get("feedback") or context.get("feedback") or context.get("replan_feedback")
            )
            updated_context = dict(context)
            if feedback:
                updated_context["replan_feedback"] = feedback
            return _with_clear_resume_target(
                state,
                {
                    "current_phase": "planner",
                    "status": "running",
                    "plan": None,
                    "h1_rejected": False,
                    "return_to_planner": False,
                    "context": updated_context,
                },
            )
        return _with_clear_resume_target(
            state,
            {
                "current_phase": "gate_h1",
                "status": "completed",
                "h1_rejected": True,
            },
        )

    # Automatically suspend execution at Gate H1
    runtime_ctx = get_runtime_context()
    db = context.get("db") or runtime_ctx.get("db")
    case_id = state.get("case_id")
    run_id = state.get("run_id")

    if db is not None and case_id is not None and run_id is not None:
        try:
            from iryx.orchestrator.services import InvestigationService

            case_uuid = uuid.UUID(str(case_id))
            run_uuid = uuid.UUID(str(run_id))
            InvestigationService(db).pause_at_gate_h1(case_id=case_uuid, run_id=run_uuid)
        except Exception as exc:
            logger.warning("Could not persist gate_h1 paused state in DB: %s", exc)
    else:
        logger.debug(
            "DB session or identifiers omitted from context during gate_h1 pause",
            extra={
                "context": {
                    "has_db": db is not None,
                    "case_id": str(case_id) if case_id else None,
                    "run_id": str(run_id) if run_id else None,
                }
            },
        )

    return _with_clear_resume_target(
        state,
        {
            "current_phase": "waiting_h1",
            "status": "paused",
        },
    )


def route_gate_h1(state: InvestigationState) -> str:
    """Conditional edge from gate_h1: route to executor if approved, planner if replan, else END."""
    if state.get("h1_approved"):
        return "executor"
    if state.get("return_to_planner") or state.get("current_phase") == "planner":
        return "planner"
    return END


def executor_node(state: InvestigationState) -> dict[str, Any]:
    """Executor phase: deterministic execution of approved forensic tools (Story 5.5).

    Strictly zero LLM calls. Executes steps sequentially via ToolRunner / Gateway.
    Transitions to analyst phase upon completion.
    """
    from iryx.orchestrator.executor import ExecutorAgent

    runtime_ctx = get_runtime_context()
    context = dict(state.get("context") or {})
    db = context.get("db") or runtime_ctx.get("db")
    tool_registry = context.get("tool_registry") or runtime_ctx.get("tool_registry")
    tool_runner = context.get("tool_runner") or runtime_ctx.get("tool_runner")

    agent = ExecutorAgent(
        tool_runner=tool_runner,
        tool_registry=tool_registry,
        db=db,
    )

    case_id = state.get("case_id")
    run_id = state.get("run_id")
    plan = state.get("plan")
    is_real_db = isinstance(db, Session) and run_id is not None

    _sync_phase_start(db, run_id, "executor", message="Exécution des outils forensiques...")
    t0 = time.perf_counter()
    result = agent.execute_sync(
        plan=plan,
        case_id=case_id,
        run_id=run_id,
        db=db,
        fail_on_zero_executed=is_real_db,
        progress_callback=(
            lambda pct, _tot, msg: _sync_phase_progress(
                db, run_id, "executor", progress=pct, message=msg
            )
        )
        if is_real_db
        else None,
    )
    elapsed_ms = max(0, int((time.perf_counter() - t0) * 1000))

    exec_count = result.executed_steps_count
    total_steps = result.total_steps_count
    obs_count = len(result.observations)
    summary_msg = (
        f"{exec_count}/{total_steps} outil(s) exécuté(s), {obs_count} observation(s)"
        if total_steps > 0
        else f"{exec_count} outil(s) exécuté(s), {obs_count} observation(s)"
    )
    if result.error_count:
        summary_msg += f" ({result.error_count} erreur(s))"
    if result.truncated_steps_count:
        summary_msg += f" [{result.truncated_steps_count} sortie(s) bornée(s)]"
    err_summary = "\n".join(result.errors)[:2000] if result.errors else None

    if result.status == "failed" or total_steps == 0:
        honest_progress = 0
    elif result.error_count == 0 and result.status == "completed":
        honest_progress = 100
    else:
        honest_progress = max(0, min(99, round((exec_count / total_steps) * 100)))

    _sync_phase_end(
        db,
        run_id,
        "executor",
        failed=(result.status == "failed"),
        paused=(result.status == "paused"),
        progress=honest_progress,
        message=summary_msg,
        error_message=err_summary,
        duration_ms=elapsed_ms,
    )

    next_phase = "analyst" if result.status == "completed" else "executor"
    next_status = "running" if result.status == "completed" else result.status

    update: dict[str, Any] = {
        "current_phase": next_phase,
        "status": next_status,
        "error_count": state.get("error_count", 0) + result.error_count,
    }
    if result.tool_executions:
        update["tool_executions"] = result.tool_executions

    # Avoid bloating PostgresSaver checkpoints with thousands of raw observations when
    # observations have already been persisted in the relational `observations` table.
    persisted_in_db = (
        isinstance(db, Session)
        and bool(result.tool_executions)
        and all(bool(te.get("tool_execution_id")) for te in result.tool_executions)
    )
    if result.observations and not persisted_in_db:
        update["observations"] = result.observations
    if result.errors:
        update["errors"] = result.errors

    return _with_clear_resume_target(state, update)


def route_executor(state: InvestigationState) -> str:
    """Conditional edge from executor: route to analyst if running, else END if paused or failed."""
    if state.get("status") in ("paused", "failed"):
        return END
    return "analyst"


def analyst_node(state: InvestigationState) -> dict[str, Any]:
    """Analyst phase: contextual interpretation of forensic observations (Story 6.2, FR22)."""
    from iryx.orchestrator.analyst import AnalystAgent

    runtime_ctx = get_runtime_context()
    context = dict(state.get("context") or {})
    llm_client: LLMClientPort | None = context.get("llm_client") or runtime_ctx.get("llm_client")
    db = context.get("db") or runtime_ctx.get("db")

    agent = AnalystAgent(
        llm_client=llm_client,
        db=db,
    )

    case_id = state.get("case_id")
    run_id = state.get("run_id")
    observations = state.get("observations") or context.get("observations") or None
    tool_executions = state.get("tool_executions") or context.get("tool_executions")
    incident_desc = context.get("incident_description") or state.get("incident_description") or ""
    is_real_db = isinstance(db, Session) and run_id is not None

    _sync_phase_start(db, run_id, "analyst", message="Analyse des observations forensiques...")
    t0 = time.perf_counter()
    result = agent.analyze_sync(
        observations=observations,
        tool_executions=tool_executions,
        case_id=case_id,
        run_id=run_id,
        incident_description=incident_desc,
        db=db,
        progress_callback=(
            lambda pct, msg: _sync_phase_progress(
                db, run_id, "analyst", progress=pct, message=msg
            )
        )
        if is_real_db
        else None,
    )
    elapsed_ms = max(0, int((time.perf_counter() - t0) * 1000))
    err_summary = "\n".join(result.errors)[:2000] if result.errors else None
    end_message = (
        f"Échec de l'analyse : {result.errors[0][:300]}"
        if result.status == "failed" and result.errors
        else (result.notification or f"{len(result.findings)} constat(s) proposé(s).")
    )
    _sync_phase_end(
        db,
        run_id,
        "analyst",
        failed=(result.status == "failed"),
        paused=(result.status == "paused"),
        progress=100 if result.status == "completed" else 0,
        message=end_message,
        error_message=err_summary,
        duration_ms=elapsed_ms,
    )

    next_phase = "verifier" if result.status == "completed" else "analyst"
    next_status = "running" if result.status == "completed" else result.status

    update: dict[str, Any] = {
        "current_phase": next_phase,
        "status": next_status,
    }

    if result.findings:
        findings_dicts = [
            f.model_dump(mode="json") if hasattr(f, "model_dump") else dict(f)
            for f in result.findings
        ]
        update["findings"] = findings_dicts

    if result.notification:
        updated_context = dict(context)
        updated_context["notification"] = result.notification
        update["context"] = _sanitize_context(updated_context)
    else:
        update["context"] = _sanitize_context(context)

    if result.errors:
        update["errors"] = result.errors

    return _with_clear_resume_target(state, update)


def route_analyst(state: InvestigationState) -> str:
    """Conditional edge from analyst: route to verifier if running, else END if paused or failed."""
    if state.get("status") in ("paused", "failed"):
        return END
    return "verifier"


def verifier_node(state: InvestigationState) -> dict[str, Any]:
    """Verifier phase: deterministic formal verification without LLM (Story 6.3, FR23, NFR-REL-01).

    Validates that each observation_ref and tool_execution_ref exists in the database
    and belongs strictly to the current case_id.
    """
    from iryx.orchestrator.verifier import FindingVerifier, VerificationStatus

    runtime_ctx = get_runtime_context()
    context = dict(state.get("context") or {})
    db = context.get("db") or runtime_ctx.get("db")
    case_id = state.get("case_id")
    run_id = state.get("run_id")
    findings = state.get("findings") or context.get("findings")

    _sync_phase_start(db, run_id, "verifier", message="Vérification formelle des références...")
    t0 = time.perf_counter()
    verifier = FindingVerifier(db=db)
    result = verifier.verify_sync(
        findings=findings,
        case_id=case_id,
        db=db,
    )
    elapsed_ms = max(0, int((time.perf_counter() - t0) * 1000))

    if result.status == VerificationStatus.FAILED:
        _sync_phase_end(
            db,
            run_id,
            "verifier",
            failed=True,
            error_message="\n".join(result.errors)[:2000] if result.errors else None,
            duration_ms=elapsed_ms,
        )
        return _with_clear_resume_target(
            state,
            {
                "current_phase": "verifier",
                "status": "failed",
                "errors": result.errors,
            },
        )

    _sync_phase_end(
        db,
        run_id,
        "verifier",
        message=f"{len(result.findings)} constat(s) vérifié(s) sans hallucination.",
        error_message="\n".join(result.errors)[:2000] if result.errors else None,
        duration_ms=elapsed_ms,
    )
    update: dict[str, Any] = {
        "current_phase": "gate_h2",
        "status": "running",
    }

    if result.findings:
        update["findings"] = result.findings

    if result.errors:
        update["errors"] = result.errors

    return _with_clear_resume_target(state, update)


def route_verifier(state: InvestigationState) -> str:
    """Conditional edge from verifier: route to gate_h2 if running, else END if paused or failed."""
    if state.get("status") in ("paused", "failed"):
        return END
    return "gate_h2"


def gate_h2_node(state: InvestigationState) -> dict[str, Any]:
    """Human Gate H2: validation of intermediate findings (Story 6.4, FR19).

    Automatically suspends execution awaiting analyst arbitration (status: paused,
    current_phase: waiting_h2). When h2_approved is True, unblocks execution towards
    the gate_h3 node. When h2_rejected is True, terminates execution.
    """
    context = dict(state.get("context") or {})

    if state.get("h2_approved"):
        return _with_clear_resume_target(
            state,
            {
                "current_phase": "gate_h2",
                "status": "running",
                "h2_approved": True,
            },
        )
    if state.get("h2_rejected"):
        return _with_clear_resume_target(
            state,
            {
                "current_phase": "gate_h2",
                "status": "completed",
                "h2_rejected": True,
            },
        )

    # Automatically suspend execution at Gate H2
    runtime_ctx = get_runtime_context()
    db = context.get("db") or runtime_ctx.get("db")
    case_id = state.get("case_id")
    run_id = state.get("run_id")

    if db is not None and case_id is not None and run_id is not None:
        try:
            from iryx.orchestrator.services import InvestigationService

            case_uuid = uuid.UUID(str(case_id))
            run_uuid = uuid.UUID(str(run_id))
            InvestigationService(db).pause_at_gate_h2(case_id=case_uuid, run_id=run_uuid)
        except Exception as exc:
            logger.warning("Could not persist gate_h2 paused state in DB: %s", exc)
    else:
        logger.debug(
            "DB session or identifiers omitted from context during gate_h2 pause",
            extra={
                "context": {
                    "has_db": db is not None,
                    "case_id": str(case_id) if case_id else None,
                    "run_id": str(run_id) if run_id else None,
                }
            },
        )

    return _with_clear_resume_target(
        state,
        {
            "current_phase": "waiting_h2",
            "status": "paused",
        },
    )


def route_gate_h2(state: InvestigationState) -> str:
    """Conditional edge from gate_h2: route to gate_h3 if approved, else END."""
    if state.get("h2_approved"):
        return "gate_h3"
    return END


def gate_h3_node(state: InvestigationState) -> dict[str, Any]:
    """Human Gate H3: autorisation d'envoi vers un LLM externe (Story 8.2, FR20).

    Suspend l'exécution en attente d'une arbitrage humain (statut: paused,
    current_phase: waiting_h3). La seule voie vers le nœud reporting (rédaction
    assistée par LLM externe) requiert h3_approved=True ; une décision
    h3_rejected route vers le nœud reporting avec le gabarit déterministe
    local, sans appel LLM. La porte constitue une barrière infranchissable :
    sans décision enregistrée, le graphe s'arrête à waiting_h3.
    """
    context = dict(state.get("context") or {})

    if state.get("h3_approved") is True:
        return _with_clear_resume_target(
            state,
            {
                "current_phase": "gate_h3",
                "status": "running",
                "h3_approved": True,
            },
        )
    if verdict_flag(state.get("h3_rejected")):
        updated_context = dict(context)
        updated_context["local_report_mode"] = True
        return _with_clear_resume_target(
            state,
            {
                "current_phase": "reporting",
                "status": "running",
                "h3_rejected": True,
                "context": _sanitize_context(updated_context),
            },
        )

    # Automatically suspend execution at Gate H3
    runtime_ctx = get_runtime_context()
    db = context.get("db") or runtime_ctx.get("db")
    case_id = state.get("case_id")
    run_id = state.get("run_id")

    if db is not None and case_id is not None and run_id is not None:
        try:
            from iryx.orchestrator.services import InvestigationService

            case_uuid = uuid.UUID(str(case_id))
            run_uuid = uuid.UUID(str(run_id))
            InvestigationService(db).pause_at_gate_h3(case_id=case_uuid, run_id=run_uuid)
        except Exception as exc:
            logger.warning("Could not persist gate_h3 paused state in DB: %s", exc)
    else:
        logger.debug(
            "DB session or identifiers omitted from context during gate_h3 pause",
            extra={
                "context": {
                    "has_db": db is not None,
                    "case_id": str(case_id) if case_id else None,
                    "run_id": str(run_id) if run_id else None,
                }
            },
        )

    return _with_clear_resume_target(
        state,
        {
            "current_phase": "waiting_h3",
            "status": "paused",
        },
    )


def reporting_node(state: InvestigationState) -> dict[str, Any]:
    """Reporting phase, guarded by Human Gate H3 (Stories 8.2 and 8.3).

    External LLM drafting is reachable only for ``h3_approved is True`` without
    an explicit rejection or a stale local flag. A rejected H3 decision uses the
    deterministic local template only. A node invoked without a DB session or a
    case identifier keeps the isolated-unit-test contract and generates nothing.
    """
    from iryx.core.exceptions import (
        CaseNotFoundException,
        InsufficientPermissionsException,
        ReportGenerationFailedException,
    )
    from iryx.reporting.services import ReportService

    context = dict(state.get("context") or {})
    runtime_ctx = get_runtime_context()

    approved = state.get("h3_approved") is True
    rejected = verdict_flag(state.get("h3_rejected"))
    stale_local_mode = verdict_flag(context.get("local_report_mode"))

    if not approved and not rejected and not stale_local_mode:
        return {"current_phase": "waiting_h3", "status": "paused"}

    external_mode = approved and not rejected and not stale_local_mode

    # A stale local flag left by an earlier rejection never silently reappears
    # after an explicit approval, but it still forces local drafting for this run.
    if approved:
        context.pop("local_report_mode", None)
    if rejected:
        context["local_report_mode"] = True

    db = context.get("db") or runtime_ctx.get("db")
    state_case_id = state.get("case_id")
    context_case_id = context.get("case_id")
    if (
        state_case_id is not None
        and context_case_id is not None
        and str(state_case_id) != str(context_case_id)
    ):
        raise ReportGenerationFailedException(
            "Identifiant de dossier incohérent entre l'état et le contexte."
        )
    case_id = state_case_id or context_case_id
    if db is None or case_id is None:
        return {
            "current_phase": "reporting",
            "status": "running",
            "context": _sanitize_context(context),
        }

    # The authenticated runtime user always wins over a checkpoint value.
    user_id = context.get("user_id")
    if runtime_ctx.get("user_id") is not None:
        user_id = runtime_ctx.get("user_id")

    run_id = state.get("run_id") or context.get("run_id")
    _sync_phase_start(db, run_id, "reporting", message="Rédaction et scellement du rapport...")
    t0 = time.perf_counter()

    try:
        # The checkpointer deliberately strips llm_client, so an approved production
        # run must obtain a rapporteur-scoped client from the dependency factory.
        # Never resolve one for local drafting. A factory failure is a generation
        # failure and must be typed/logged below, not escape the reporting node.
        llm_client = runtime_ctx.get("llm_client") or context.get("llm_client")
        if external_mode and llm_client is None:
            llm_client = get_llm_client(role=LLMRole.RAPPORTEUR)
        service = ReportService(db)
        reports = service.generate_report(
            case_id=case_id,
            user_id=user_id,
            internal=user_id is None,
            h3_approved=external_mode,
            h3_rejected=rejected,
            local_report_mode=stale_local_mode or rejected,
            pseudonymizer=runtime_ctx.get("pseudonymizer") or context.get("pseudonymizer"),
            llm_client=llm_client,
            run_id=run_id,
            invalid_finding_titles=context.get("invalid_finding_titles"),
        )
    except (InsufficientPermissionsException, CaseNotFoundException) as exc:
        _sync_phase_end(db, run_id, "reporting", failed=True, error_message=str(exc))
        raise
    except Exception as exc:
        error = (
            exc
            if isinstance(exc, ReportGenerationFailedException)
            else ReportGenerationFailedException(
                f"Échec de génération du rapport : {type(exc).__name__}."
            )
        )
        _sync_phase_end(db, run_id, "reporting", failed=True, error_message=str(error))
        logger.error(
            "Report generation failed (%s): %s",
            type(exc).__name__,
            error,
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run_id) if run_id else None,
                    "phase": "reporting",
                    "error": str(error),
                }
            },
        )
        raise error from exc

    elapsed_ms = max(0, int((time.perf_counter() - t0) * 1000))
    formats: dict[str, dict[str, Any]] = {}
    for report in reports:
        formats[str(report.format)] = {
            "id": str(report.id),
            "sha256": report.sha256,
            "status": str(report.status),
            "version": report.version,
        }
    generation_id = str(reports[0].generation_id) if reports else None
    report_version = reports[0].version if reports else None
    report_state: dict[str, Any] = {
        "generation_id": generation_id,
        "version": report_version,
        "status": str(reports[0].status) if reports else None,
        "formats": formats,
        **formats,
    }
    _sync_phase_end(
        db,
        run_id,
        "reporting",
        message=f"Rapport v{report_version} scellé." if report_version else "Rapport scellé.",
        duration_ms=elapsed_ms,
    )
    context["report_generation_id"] = generation_id
    return _with_clear_resume_target(
        state,
        {
            "current_phase": "reporting",
            "status": "completed",
            "report": report_state,
            "context": _sanitize_context(context),
        },
    )


def route_entry(state: InvestigationState) -> str:
    """Conditional entry edge: jump directly to resume_target when resuming, else triage."""
    target = state.get("resume_target")
    if isinstance(target, str):
        mapped = _ENTRY_ROUTE_MAP.get(target.strip().lower())
        if mapped is not None:
            return mapped
    return "triage"


def build_investigation_graph(checkpointer: Any | None = None) -> CompiledStateGraph:
    """Build and compile the LangGraph investigation state graph with the 9 mandatory nodes."""
    workflow = StateGraph(InvestigationState)

    # Register all 9 nodes
    workflow.add_node("triage", triage_node)
    workflow.add_node("planner", planner_node)
    workflow.add_node("gate_h1", gate_h1_node)
    workflow.add_node("executor", executor_node)
    workflow.add_node("analyst", analyst_node)
    workflow.add_node("verifier", verifier_node)
    workflow.add_node("gate_h2", gate_h2_node)
    workflow.add_node("gate_h3", gate_h3_node)
    workflow.add_node("reporting", reporting_node)

    # Scaffolding edges
    workflow.add_conditional_edges(
        START,
        route_entry,
        {
            "triage": "triage",
            "planner": "planner",
            "gate_h1": "gate_h1",
            "executor": "executor",
            "analyst": "analyst",
            "verifier": "verifier",
            "gate_h2": "gate_h2",
            "gate_h3": "gate_h3",
            "reporting": "reporting",
        },
    )
    workflow.add_edge("triage", "planner")
    workflow.add_conditional_edges(
        "planner",
        route_planner,
        {
            "gate_h1": "gate_h1",
            END: END,
        },
    )
    workflow.add_conditional_edges(
        "gate_h1",
        route_gate_h1,
        {
            "executor": "executor",
            "planner": "planner",
            END: END,
        },
    )
    workflow.add_conditional_edges(
        "executor",
        route_executor,
        {
            "analyst": "analyst",
            END: END,
        },
    )
    workflow.add_conditional_edges(
        "analyst",
        route_analyst,
        {
            "verifier": "verifier",
            END: END,
        },
    )
    workflow.add_conditional_edges(
        "verifier",
        route_verifier,
        {
            "gate_h2": "gate_h2",
            END: END,
        },
    )
    workflow.add_conditional_edges(
        "gate_h2",
        route_gate_h2,
        {
            "gate_h3": "gate_h3",
            END: END,
        },
    )
    workflow.add_edge("gate_h3", "reporting")
    workflow.add_edge("reporting", END)

    return workflow.compile(checkpointer=checkpointer)
