"""Investigation Run business logic and anti-concurrency orchestration services."""

import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from iryx.audit.services import AuditService
from iryx.cases.models import Case, CaseStatus
from iryx.core.exceptions import (
    CannotResumeTerminatedSessionException,
    CaseNotFoundException,
    GateActionRequiredException,
    InvalidGateStateException,
    InvalidPlanException,
    InvestigationAlreadyRunningException,
    InvestigationNotFoundException,
    PlanNotFoundException,
    ReportGenerationFailedException,
    UnreviewedFindingsException,
    ValidationException,
)
from iryx.orchestrator.checkpointer import get_checkpointer
from iryx.orchestrator.dispatcher import (
    InvestigationDispatcher,
    get_investigation_dispatcher,
)
from iryx.orchestrator.graph import (
    _sanitize_context,
    _utc,
    build_investigation_graph,
    get_runtime_context,
    set_runtime_context,
)
from iryx.orchestrator.models import (
    InvestigationRun,
    InvestigationStatus,
    Phase,
    PhaseName,
    PhaseStatus,
)
from iryx.orchestrator.schemas import (
    AnonymizedPreviewOut,
    H1Decision,
    H1DecisionRequest,
    H1DecisionResponse,
    H2Decision,
    H2DecisionRequest,
    H2DecisionResponse,
    H3Decision,
    H3DecisionRequest,
    H3DecisionResponse,
    InvestigationPlan,
    PhaseOut,
)
from iryx.reporting.verdicts import verdict_flag

logger = logging.getLogger("iryx.orchestrator")


class InvestigationService:
    """Service handling investigation run lifecycles, concurrency checks, and phase transitions."""

    def __init__(
        self,
        db: Session,
        checkpointer: Any | None = None,
        dispatcher: InvestigationDispatcher | None = None,
    ) -> None:
        self.db = db
        self._checkpointer = checkpointer
        self._dispatcher = dispatcher

    @property
    def checkpointer(self) -> Any:
        """Lazily resolve the LangGraph checkpointer only when graph operations require it."""
        if self._checkpointer is None:
            self._checkpointer = get_checkpointer()
        return self._checkpointer

    @checkpointer.setter
    def checkpointer(self, value: Any | None) -> None:
        self._checkpointer = value

    @property
    def dispatcher(self) -> InvestigationDispatcher:
        """Lazily resolve the asynchronous investigation dispatcher."""
        if self._dispatcher is None:
            self._dispatcher = get_investigation_dispatcher()
        return self._dispatcher

    @dispatcher.setter
    def dispatcher(self, value: InvestigationDispatcher | None) -> None:
        self._dispatcher = value

    def _dispatch_step(
        self,
        run: InvestigationRun,
        user_id: uuid.UUID | None = None,
    ) -> None:
        """Dispatch background graph progression, marking the run failed if publish fails."""
        try:
            self.dispatcher.dispatch(case_id=run.case_id, run_id=run.id, user_id=user_id)
        except Exception as exc:
            logger.error(
                "Échec de publication de la tâche Celery d'investigation",
                extra={
                    "context": {
                        "case_id": str(run.case_id),
                        "run_id": str(run.id),
                        "current_phase": str(run.current_phase),
                        "error": str(exc),
                    }
                },
                exc_info=True,
            )
            run.status = InvestigationStatus.FAILED
            run.error_count += 1
            run.updated_at = datetime.now(UTC)
            self.db.commit()

    def _reset_checkpointer_for_replan(
        self,
        run: InvestigationRun,
        feedback: str | None,
    ) -> None:
        """Clear stale plan and propagate analyst feedback in the checkpointer before replanning."""
        try:
            graph = build_investigation_graph(checkpointer=self.checkpointer)
            config = {"configurable": {"thread_id": str(run.id)}}
            snapshot = graph.get_state(config)
            values = dict(snapshot.values or {}) if snapshot else {}
            context = dict(values.get("context") or {})
            if feedback:
                context["replan_feedback"] = feedback
            update: dict[str, Any] = {
                "plan": None,
                "h1_approved": False,
                "h1_rejected": False,
                "return_to_planner": False,
                "current_phase": "planner",
                "resume_target": "planner",
                "status": "running",
                "context": _sanitize_context(context),
            }
            if not values:
                update.update(
                    {
                        "case_id": str(run.case_id),
                        "run_id": str(run.id),
                        "iteration_count": run.iteration_count,
                        "error_count": run.error_count,
                    }
                )
            graph.update_state(config, update)
        except Exception as exc:
            logger.warning(
                "Could not reset checkpointer state for H1 replanification: %s",
                exc,
                extra={"context": {"case_id": str(run.case_id), "run_id": str(run.id)}},
            )

    def start_investigation(self, case_id: uuid.UUID) -> InvestigationRun:
        """Create a new investigation run and initial triage phase for a case.

        Acquires a row-level lock on the Case to prevent TOCTOU race conditions.
        Rejects creation if the case is closed or if an active session ('pending',
        'running', 'paused') already exists.
        """
        # Row lock on Case (EC-1 / BH-1)
        case = self.db.scalar(select(Case).where(Case.id == case_id).with_for_update())
        if case is None:
            raise CaseNotFoundException()

        # Invariant check: cannot start investigation on a closed case (BH-14)
        if case.status == CaseStatus.CLOSED:
            raise ValidationException(
                message="Impossible de démarrer une investigation sur un dossier fermé.",
                code="CASE_CLOSED",
            )

        active_run = self.db.scalar(
            select(InvestigationRun).where(
                InvestigationRun.case_id == case_id,
                InvestigationRun.status.in_(
                    [
                        InvestigationStatus.PENDING,
                        InvestigationStatus.RUNNING,
                        InvestigationStatus.PAUSED,
                    ]
                ),
            )
        )
        if active_run is not None:
            raise InvestigationAlreadyRunningException(
                message="Une session d'investigation est déjà active sur ce dossier."
            )

        now = datetime.now(UTC)
        run = InvestigationRun(
            id=uuid.uuid4(),
            case_id=case_id,
            status=InvestigationStatus.RUNNING,
            current_phase=PhaseName.TRIAGE,
            iteration_count=0,
            error_count=0,
            started_at=now,
            updated_at=now,
        )
        self.db.add(run)
        self.db.flush()

        initial_phase = Phase(
            id=uuid.uuid4(),
            investigation_run_id=run.id,
            phase_name=PhaseName.TRIAGE,
            status=PhaseStatus.ACTIVE,
            progress=0,
            last_message="Qualification initiale des preuves...",
            started_at=now,
        )
        self.db.add(initial_phase)
        self.db.commit()

        logger.info(
            "Investigation run started successfully",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run.id),
                    "current_phase": str(run.current_phase),
                }
            },
        )

        self._dispatch_step(run)

        return self.get_investigation_run(case_id=case_id, run_id=run.id)

    def get_investigation_run(self, case_id: uuid.UUID, run_id: uuid.UUID) -> InvestigationRun:
        """Retrieve an investigation run by id for a given case."""
        logger.info(
            "Retrieving investigation run",
            extra={"context": {"case_id": str(case_id), "run_id": str(run_id)}},
        )
        run = self.db.scalar(
            select(InvestigationRun)
            .options(selectinload(InvestigationRun.phases))
            .where(
                InvestigationRun.id == run_id,
                InvestigationRun.case_id == case_id,
            )
        )
        if run is None:
            raise InvestigationNotFoundException(
                message=(
                    "La session d'investigation demandée n'existe pas ou "
                    "n'appartient pas à ce dossier."
                )
            )
        return run

    def list_investigation_runs(self, case_id: uuid.UUID) -> list[InvestigationRun]:
        """List all investigation runs for a case ordered by started_at descending."""
        logger.info(
            "Listing investigation runs",
            extra={"context": {"case_id": str(case_id)}},
        )
        stmt = (
            select(InvestigationRun)
            .options(selectinload(InvestigationRun.phases))
            .where(InvestigationRun.case_id == case_id)
            .order_by(InvestigationRun.started_at.desc(), InvestigationRun.id.desc())
        )
        return list(self.db.scalars(stmt).all())

    def save_validated_plan(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        plan: InvestigationPlan | dict[str, Any],
    ) -> InvestigationRun:
        """Persist the validated investigation plan onto the InvestigationRun entity."""
        run = self.get_investigation_run(case_id=case_id, run_id=run_id)

        plan_data: dict[str, Any]
        if isinstance(plan, InvestigationPlan):
            plan_data = plan.model_dump(mode="json")
        elif isinstance(plan, dict):
            try:
                validated = InvestigationPlan.model_validate(plan)
                plan_data = validated.model_dump(mode="json")
            except ValidationError as exc:
                raise InvalidPlanException(
                    message=f"Plan d'investigation invalide : {exc}",
                ) from exc
        else:
            raise InvalidPlanException(
                message="Format de plan d'investigation invalide pour la persistance.",
            )

        run.validated_plan = plan_data
        run.updated_at = datetime.now(UTC)
        self.db.commit()
        self.db.refresh(run)

        logger.info(
            "Investigation plan successfully saved to run",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run_id),
                    "steps_count": len(plan_data.get("steps", [])),
                }
            },
        )
        return run

    def pause_investigation(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        reason: str | None = None,
    ) -> InvestigationRun:
        """Pause an investigation run (e.g. waiting for sealed evidence)."""
        run = self.get_investigation_run(case_id=case_id, run_id=run_id)

        if run.status in (InvestigationStatus.COMPLETED, InvestigationStatus.FAILED):
            raise ValidationException(
                message=f"Impossible de suspendre une session avec le statut '{run.status}'.",
                code="INVALID_STATUS_TRANSITION",
            )

        run.status = InvestigationStatus.PAUSED
        run.updated_at = datetime.now(UTC)
        self.db.commit()
        self.db.refresh(run)

        logger.info(
            "Investigation run paused",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run_id),
                    "reason": reason or "attente de preuves scellées",
                }
            },
        )
        return run

    def get_investigation_plan(self, case_id: uuid.UUID, run_id: uuid.UUID) -> InvestigationPlan:
        """Retrieve the validated investigation plan associated with a run.

        Raises:
            InvestigationNotFoundException: If the run doesn't exist or doesn't belong to the case.
            PlanNotFoundException: If no plan has been generated or associated with the run yet.
            InvalidPlanException: If the stored plan data fails schema validation.
        """
        run = self.get_investigation_run(case_id=case_id, run_id=run_id)
        if run.validated_plan is None:
            raise PlanNotFoundException(
                message="Aucun plan d'investigation n'est associé à cette session.",
                code="PLAN_NOT_FOUND",
            )
        try:
            return InvestigationPlan.model_validate(run.validated_plan)
        except ValidationError as exc:
            raise InvalidPlanException(
                message=f"Plan d'investigation invalide en base : {exc}",
            ) from exc

    def _pause_at_gate(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        *,
        gate_phase_name: PhaseName,
        waiting_phase_name: PhaseName,
        log_message: str,
    ) -> InvestigationRun:
        """Shared transition putting an active investigation run in PAUSED state at a human gate."""
        run = self.get_investigation_run(case_id=case_id, run_id=run_id)

        if run.status in (InvestigationStatus.COMPLETED, InvestigationStatus.FAILED):
            raise ValidationException(
                message=f"Impossible de suspendre une session avec le statut '{run.status}'.",
                code="INVALID_STATUS_TRANSITION",
            )

        now = datetime.now(UTC)
        run.status = InvestigationStatus.PAUSED
        run.current_phase = waiting_phase_name
        run.updated_at = now

        active_phases = list(
            self.db.scalars(
                select(Phase).where(
                    Phase.investigation_run_id == run.id,
                    Phase.status == PhaseStatus.ACTIVE,
                )
            ).all()
        )
        has_gate_active = False
        for active_phase in active_phases:
            if active_phase.phase_name == gate_phase_name and not has_gate_active:
                has_gate_active = True
            else:
                active_phase.status = PhaseStatus.COMPLETED
                active_phase.completed_at = now
                if active_phase.progress is None:
                    active_phase.progress = 100
                if active_phase.duration_ms is None:
                    active_phase.duration_ms = max(
                        0, int((now - _utc(active_phase.started_at)).total_seconds() * 1000)
                    )

        if not has_gate_active:
            gate_phase = Phase(
                id=uuid.uuid4(),
                investigation_run_id=run.id,
                phase_name=gate_phase_name,
                status=PhaseStatus.ACTIVE,
                started_at=now,
            )
            self.db.add(gate_phase)

        self.db.commit()
        self.db.refresh(run)

        logger.info(
            log_message,
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run_id),
                    "current_phase": str(run.current_phase),
                    "status": str(run.status),
                }
            },
        )
        return run

    def pause_at_gate_h1(self, case_id: uuid.UUID, run_id: uuid.UUID) -> InvestigationRun:
        """Pause an investigation run at Human Gate H1 awaiting analyst validation."""
        return self._pause_at_gate(
            case_id,
            run_id,
            gate_phase_name=PhaseName.GATE_H1,
            waiting_phase_name=PhaseName.WAITING_H1,
            log_message="Investigation run paused at Human Gate H1",
        )

    def arbitrate_gate_h1(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        decision_request: H1DecisionRequest,
        user_id: uuid.UUID | None = None,
    ) -> H1DecisionResponse:
        """Arbitrate Human Gate H1: approve, modify, or reject the proposed investigation plan."""
        # Pessimistic row-level lock on InvestigationRun
        run = self.db.scalar(
            select(InvestigationRun)
            .options(selectinload(InvestigationRun.phases))
            .where(
                InvestigationRun.id == run_id,
                InvestigationRun.case_id == case_id,
            )
            .with_for_update()
        )
        if run is None:
            raise InvestigationNotFoundException(
                message=(
                    "La session d'investigation demandée n'existe pas ou "
                    "n'appartient pas à ce dossier."
                )
            )

        # Invariant check: run must be paused at gate H1
        is_gate_h1 = run.status == InvestigationStatus.PAUSED and str(run.current_phase) in (
            PhaseName.GATE_H1,
            PhaseName.WAITING_H1,
            "gate_h1",
            "waiting_h1",
        )
        if not is_gate_h1:
            raise InvalidGateStateException(
                message=(
                    "La session d'investigation n'est pas en attente d'arbitrage sur la porte H1."
                ),
                code="INVALID_GATE_STATE",
            )

        now = datetime.now(UTC)
        run.updated_at = now

        # Close current active gate phase
        active_phase = self.db.scalar(
            select(Phase).where(
                Phase.investigation_run_id == run.id,
                Phase.status == PhaseStatus.ACTIVE,
            )
        )
        if active_phase is not None:
            active_phase.status = PhaseStatus.COMPLETED
            active_phase.completed_at = now

        message: str

        if decision_request.decision == H1Decision.APPROVE:
            if run.validated_plan is None:
                raise PlanNotFoundException(
                    message=(
                        "Aucun plan d'investigation n'est associé à cette session pour approbation."
                    ),
                    code="PLAN_NOT_FOUND",
                )
            run.status = InvestigationStatus.RUNNING
            run.current_phase = PhaseName.EXECUTOR

            # Next phase: executor
            next_phase = Phase(
                id=uuid.uuid4(),
                investigation_run_id=run.id,
                phase_name=PhaseName.EXECUTOR,
                status=PhaseStatus.ACTIVE,
                progress=0,
                last_message="Initialisation de l'exécution des outils forensiques...",
                started_at=now,
            )
            self.db.add(next_phase)
            message = (
                "Plan d'investigation approuvé avec succès. Transition vers la phase d'exécution."
            )

        elif decision_request.decision == H1Decision.MODIFY:
            if decision_request.modified_plan is None:
                raise ValidationException(
                    message="Un plan modifié est requis pour la décision 'modify'.",
                    code="MISSING_MODIFIED_PLAN",
                )

            # Validate against InvestigationPlan
            try:
                if isinstance(decision_request.modified_plan, InvestigationPlan):
                    plan_obj = decision_request.modified_plan
                elif isinstance(decision_request.modified_plan, dict):
                    plan_obj = InvestigationPlan.model_validate(decision_request.modified_plan)
                else:
                    raise ValueError("Format de plan invalide.")
            except Exception as exc:
                raise InvalidPlanException(
                    message=f"Plan d'investigation modifié invalide : {exc}",
                    code="INVALID_PLAN",
                ) from exc

            # Verify tools in ToolRegistry whitelist
            from iryx.gateway.registry import get_tool_registry

            tool_reg = get_tool_registry()
            authorized_tools = set(tool_reg.list_tool_names()) | set(
                getattr(tool_reg, "_whitelist", set())
            )
            for step in plan_obj.steps:
                if step.tool_name not in authorized_tools:
                    raise InvalidPlanException(
                        message=(
                            f"Outil non autorisé ou inconnu '{step.tool_name}'. "
                            f"Outils autorisés : {sorted(authorized_tools)}"
                        ),
                        code="INVALID_PLAN",
                    )

            # Verify target evidences belong to this case
            from iryx.evidence.models import Evidence

            target_evidence_ids = {step.target_evidence_id for step in plan_obj.steps}
            existing_ids = set(
                self.db.scalars(
                    select(Evidence.id).where(
                        Evidence.case_id == case_id,
                        Evidence.id.in_(target_evidence_ids),
                        Evidence.sha256.isnot(None),
                        Evidence.sha256 != "",
                    )
                ).all()
            )
            for target_id in target_evidence_ids:
                if target_id not in existing_ids:
                    raise InvalidPlanException(
                        message=(
                            f"La preuve ciblée '{target_id}' n'existe pas, "
                            "n'appartient pas à ce dossier ou n'est pas scellée."
                        ),
                        code="INVALID_PLAN",
                    )

            plan_dict = plan_obj.model_dump(mode="json")
            run.validated_plan = plan_dict
            run.status = InvestigationStatus.RUNNING
            run.current_phase = PhaseName.EXECUTOR

            # Next phase: executor
            next_phase = Phase(
                id=uuid.uuid4(),
                investigation_run_id=run.id,
                phase_name=PhaseName.EXECUTOR,
                status=PhaseStatus.ACTIVE,
                progress=0,
                last_message="Initialisation de l'exécution des outils forensiques...",
                started_at=now,
            )
            self.db.add(next_phase)
            message = (
                "Plan d'investigation modifié et validé avec succès. "
                "Transition vers la phase d'exécution."
            )

        elif decision_request.decision == H1Decision.REJECT:
            if decision_request.return_to_planner:
                if run.iteration_count >= 5:
                    raise ValidationException(
                        message="Nombre maximal d'itérations de replanification atteint (5).",
                        code="MAX_ITERATIONS_REACHED",
                    )
                run.status = InvestigationStatus.RUNNING
                run.current_phase = PhaseName.PLANNER
                run.iteration_count += 1
                run.validated_plan = None

                # Next phase: planner
                next_phase = Phase(
                    id=uuid.uuid4(),
                    investigation_run_id=run.id,
                    phase_name=PhaseName.PLANNER,
                    status=PhaseStatus.ACTIVE,
                    progress=0,
                    last_message="Replanification en cours avec retour analyste...",
                    started_at=now,
                )
                self.db.add(next_phase)
                message = (
                    "Plan d'investigation rejeté avec demande de replanification. "
                    "Retour vers la phase Planner."
                )
            else:
                run.status = InvestigationStatus.COMPLETED
                run.current_phase = PhaseName.GATE_H1
                message = (
                    "Plan d'investigation rejeté par l'analyste. Session d'investigation terminée."
                )
        else:
            raise ValidationException(
                message=f"Décision d'arbitrage invalide : '{decision_request.decision}'.",
                code="INVALID_DECISION",
            )

        audit_service = AuditService(self.db)
        audit_service.record(
            action="GATE_H1_DECISION",
            actor_id=user_id,
            case_id=case_id,
            target_type="InvestigationRun",
            target_id=run.id,
            details={
                "decision": decision_request.decision,
                "feedback": decision_request.feedback,
                "return_to_planner": decision_request.return_to_planner,
            },
        )

        self.db.commit()
        self.db.refresh(run)

        if decision_request.decision == H1Decision.REJECT and decision_request.return_to_planner:
            self._reset_checkpointer_for_replan(run, decision_request.feedback)
        elif decision_request.decision in (H1Decision.APPROVE, H1Decision.MODIFY):
            try:
                graph = build_investigation_graph(checkpointer=self.checkpointer)
                config = {"configurable": {"thread_id": str(run.id)}}
                snapshot = graph.get_state(config)
                if snapshot and snapshot.values:
                    graph.update_state(
                        config,
                        {
                            "h1_approved": True,
                            "h1_rejected": False,
                            "return_to_planner": False,
                            "plan": run.validated_plan,
                            "current_phase": "executor",
                            "resume_target": "executor",
                            "status": "running",
                        },
                    )
            except Exception as exc:
                logger.warning(
                    "Could not update checkpointer state after H1 approval: %s",
                    exc,
                    extra={"context": {"case_id": str(case_id), "run_id": str(run.id)}},
                )

        logger.info(
            "Human Gate H1 arbitration recorded",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run.id),
                    "user_id": str(user_id) if user_id else None,
                    "decision": str(decision_request.decision),
                    "feedback": decision_request.feedback,
                    "return_to_planner": decision_request.return_to_planner,
                    "current_phase": str(run.current_phase),
                    "status": str(run.status),
                }
            },
        )

        if run.status == InvestigationStatus.RUNNING:
            self._dispatch_step(run, user_id=user_id)
            self.db.refresh(run)

        return H1DecisionResponse(
            run_id=run.id,
            case_id=run.case_id,
            status=run.status,
            current_phase=run.current_phase,
            decision=decision_request.decision,
            validated_plan=run.validated_plan,
            message=message,
            phases=[PhaseOut.model_validate(p) for p in run.phases],
        )

    def pause_at_gate_h2(self, case_id: uuid.UUID, run_id: uuid.UUID) -> InvestigationRun:
        """Pause an investigation run at Human Gate H2 awaiting analyst validation of findings."""
        return self._pause_at_gate(
            case_id,
            run_id,
            gate_phase_name=PhaseName.GATE_H2,
            waiting_phase_name=PhaseName.WAITING_H2,
            log_message="Investigation run paused at Human Gate H2",
        )

    def arbitrate_gate_h2(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        decision_request: H2DecisionRequest,
        user_id: uuid.UUID | None = None,
    ) -> H2DecisionResponse:
        """Arbitrate Human Gate H2: proceed to gate_h3 or reject after validating findings."""
        # Pessimistic row-level lock on InvestigationRun
        run = self.db.scalar(
            select(InvestigationRun)
            .options(selectinload(InvestigationRun.phases))
            .where(
                InvestigationRun.id == run_id,
                InvestigationRun.case_id == case_id,
            )
            .with_for_update()
        )
        if run is None:
            raise InvestigationNotFoundException(
                message=(
                    "La session d'investigation demandée n'existe pas ou "
                    "n'appartient pas à ce dossier."
                )
            )

        # Invariant check: run must be paused at gate H2
        is_gate_h2 = run.status == InvestigationStatus.PAUSED and str(run.current_phase) in (
            PhaseName.GATE_H2,
            PhaseName.WAITING_H2,
            "gate_h2",
            "waiting_h2",
        )
        if not is_gate_h2:
            raise InvalidGateStateException(
                message=(
                    "La session d'investigation n'est pas en attente d'arbitrage sur la porte H2."
                ),
                code="INVALID_GATE_STATE",
                status_code=400,
            )

        now = datetime.now(UTC)
        run.updated_at = now

        message: str

        if decision_request.decision == H2Decision.PROCEED:
            from iryx.analytics.models import Finding, FindingStatus

            proposed_count = (
                self.db.scalar(
                    select(func.count(Finding.id)).where(
                        Finding.case_id == case_id,
                        Finding.status == FindingStatus.PROPOSED,
                    )
                )
                or 0
            )
            if proposed_count > 0:
                raise UnreviewedFindingsException(
                    message=(
                        f"Impossible de valider la porte H2 : {proposed_count} constat(s) "
                        "sont encore en attente de revue ('proposed')."
                    ),
                )

            # Close current active gate phase
            active_phase = self.db.scalar(
                select(Phase).where(
                    Phase.investigation_run_id == run.id,
                    Phase.status == PhaseStatus.ACTIVE,
                )
            )
            if active_phase is not None:
                active_phase.status = PhaseStatus.COMPLETED
                active_phase.completed_at = now

            run.status = InvestigationStatus.RUNNING
            run.current_phase = PhaseName.GATE_H3

            next_phase = Phase(
                id=uuid.uuid4(),
                investigation_run_id=run.id,
                phase_name=PhaseName.GATE_H3,
                status=PhaseStatus.ACTIVE,
                progress=0,
                last_message="En attente d'autorisation de confidentialité H3...",
                started_at=now,
            )
            self.db.add(next_phase)
            message = (
                "Validation des constats approuvée à la porte H2. "
                "Transition vers la phase suivante."
            )

        elif decision_request.decision == H2Decision.REJECT:
            # Close current active gate phase
            active_phase = self.db.scalar(
                select(Phase).where(
                    Phase.investigation_run_id == run.id,
                    Phase.status == PhaseStatus.ACTIVE,
                )
            )
            if active_phase is not None:
                active_phase.status = PhaseStatus.COMPLETED
                active_phase.completed_at = now

            run.status = InvestigationStatus.COMPLETED
            run.current_phase = PhaseName.GATE_H2
            message = (
                "Session d'investigation rejetée à la porte H2 par l'analyste. Session terminée."
            )
        else:
            raise ValidationException(
                message=f"Décision d'arbitrage invalide : '{decision_request.decision}'.",
                code="INVALID_DECISION",
                status_code=400,
            )

        audit_service = AuditService(self.db)
        audit_service.record(
            action="GATE_H2_DECISION",
            actor_id=user_id,
            case_id=case_id,
            target_type="InvestigationRun",
            target_id=run.id,
            details={
                "decision": decision_request.decision,
                "feedback": decision_request.feedback,
                "current_phase": str(run.current_phase),
            },
        )

        self.db.commit()
        self.db.refresh(run)

        try:
            graph = build_investigation_graph(checkpointer=self.checkpointer)
            config = {"configurable": {"thread_id": str(run.id)}}
            snapshot = graph.get_state(config)
            if snapshot and snapshot.values:
                if decision_request.decision == H2Decision.PROCEED:
                    graph.update_state(
                        config,
                        {
                            "h2_approved": True,
                            "h2_rejected": False,
                            "current_phase": "gate_h3",
                            "resume_target": "gate_h3",
                            "status": "running",
                        },
                    )
                elif decision_request.decision == H2Decision.REJECT:
                    graph.update_state(
                        config,
                        {
                            "h2_approved": False,
                            "h2_rejected": True,
                            "current_phase": "gate_h2",
                            "resume_target": None,
                            "status": "completed",
                        },
                    )
        except Exception as exc:
            logger.warning(
                "Could not update checkpointer state after H2 arbitration: %s",
                exc,
                extra={"context": {"case_id": str(case_id), "run_id": str(run.id)}},
            )

        logger.info(
            "Human Gate H2 arbitration recorded",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run.id),
                    "user_id": str(user_id) if user_id else None,
                    "decision": str(decision_request.decision),
                    "feedback": decision_request.feedback,
                    "current_phase": str(run.current_phase),
                    "status": str(run.status),
                }
            },
        )

        if run.status == InvestigationStatus.RUNNING:
            self._dispatch_step(run, user_id=user_id)
            self.db.refresh(run)

        return H2DecisionResponse(
            run_id=run.id,
            case_id=run.case_id,
            status=run.status,
            current_phase=run.current_phase,
            decision=decision_request.decision,
            message=message,
            phases=[PhaseOut.model_validate(p) for p in run.phases],
        )

    def pause_at_gate_h3(self, case_id: uuid.UUID, run_id: uuid.UUID) -> InvestigationRun:
        """Pause an investigation run at Human Gate H3 awaiting analyst authorization."""
        return self._pause_at_gate(
            case_id,
            run_id,
            gate_phase_name=PhaseName.GATE_H3,
            waiting_phase_name=PhaseName.WAITING_H3,
            log_message="Investigation run paused at Human Gate H3",
        )

    def arbitrate_gate_h3(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        decision_request: H3DecisionRequest,
        user_id: uuid.UUID | None = None,
    ) -> H3DecisionResponse:
        """Arbitrate Human Gate H3: approve the external LLM send or use the local template."""
        # Pessimistic row-level lock on InvestigationRun
        run = self.db.scalar(
            select(InvestigationRun)
            .options(selectinload(InvestigationRun.phases))
            .where(
                InvestigationRun.id == run_id,
                InvestigationRun.case_id == case_id,
            )
            .with_for_update()
        )
        if run is None:
            raise InvestigationNotFoundException(
                message=(
                    "La session d'investigation demandée n'existe pas ou "
                    "n'appartient pas à ce dossier."
                )
            )

        # Invariant check: run must be paused at gate H3
        is_gate_h3 = run.status == InvestigationStatus.PAUSED and str(run.current_phase) in (
            PhaseName.GATE_H3,
            PhaseName.WAITING_H3,
            "gate_h3",
            "waiting_h3",
        )
        if not is_gate_h3:
            raise InvalidGateStateException(
                message=(
                    "La session d'investigation n'est pas en attente d'arbitrage sur la porte H3."
                ),
                code="INVALID_GATE_STATE",
                status_code=400,
            )

        # The checkpointer is the source of truth for gate decisions (Story 5.6).
        # The H3 verdict is written there before the DB transaction commits so a
        # resume cannot silently re-approve an external LLM send after a reject.
        approved = decision_request.decision == H3Decision.APPROVE
        graph = build_investigation_graph(checkpointer=self.checkpointer)
        config = {"configurable": {"thread_id": str(run.id)}}
        snapshot = graph.get_state(config)
        context = dict((snapshot.values or {}).get("context") or {})
        context["h3_feedback"] = decision_request.feedback
        if approved:
            # A refusal from a previous arbitration must not survive an approval.
            context.pop("local_report_mode", None)
        else:
            context["local_report_mode"] = True

        pseudonymizer = self._restore_report_pseudonymizer(case_id, context)
        if approved and context.get("pseudonymization_token") is None:
            from iryx.reporting.pseudonymizer import DeterministicPseudonymizer

            pseudonymizer = pseudonymizer or DeterministicPseudonymizer()
            pseudonymizer.get_store(case_id)
            context["pseudonymization_token"] = pseudonymizer.export_token(case_id)
            context["pseudonymization_case_id"] = str(case_id)

        self._inject_runtime(
            db=self.db,
            user_id=user_id,
            pseudonymizer=pseudonymizer,
        )

        state_update: dict[str, Any] = {
            "h3_approved": approved,
            "h3_rejected": not approved,
            "current_phase": "gate_h3" if approved else "reporting",
            "resume_target": "reporting",
            "status": "running",
            "context": _sanitize_context(context),
        }

        now = datetime.now(UTC)
        run.updated_at = now

        # Close current active gate phase
        active_phase = self.db.scalar(
            select(Phase).where(
                Phase.investigation_run_id == run.id,
                Phase.status == PhaseStatus.ACTIVE,
            )
        )
        if active_phase is not None:
            active_phase.status = PhaseStatus.COMPLETED
            active_phase.completed_at = now

        if decision_request.decision == H3Decision.APPROVE:
            run.status = InvestigationStatus.RUNNING
            run.current_phase = PhaseName.REPORTING

            next_phase = Phase(
                id=uuid.uuid4(),
                investigation_run_id=run.id,
                phase_name=PhaseName.REPORTING,
                status=PhaseStatus.ACTIVE,
                progress=0,
                last_message="Initialisation de la rédaction du rapport...",
                started_at=now,
            )
            self.db.add(next_phase)
            message = (
                "Autorisation d'envoi vers le LLM externe accordée à la porte H3. "
                "Transition vers le nœud de rédaction du rapport."
            )
        else:
            # REJECT: fall back to the deterministic local template (Story 8.2, AC 2)
            run.status = InvestigationStatus.RUNNING
            run.current_phase = PhaseName.REPORTING

            next_phase = Phase(
                id=uuid.uuid4(),
                investigation_run_id=run.id,
                phase_name=PhaseName.REPORTING,
                status=PhaseStatus.ACTIVE,
                progress=0,
                last_message="Initialisation de la rédaction du rapport...",
                started_at=now,
            )
            self.db.add(next_phase)
            message = (
                "Envoi externe refusé à la porte H3 par l'analyste. "
                "Le rapport sera compilé par le gabarit déterministe local, sans appel LLM."
            )

        audit_service = AuditService(self.db)
        audit_service.record(
            action="GATE_H3_DECISION",
            actor_id=user_id,
            case_id=case_id,
            target_type="InvestigationRun",
            target_id=run.id,
            details={
                "decision": decision_request.decision,
                "feedback": decision_request.feedback,
                "approved": approved,
            },
        )

        # Persist the H3 verdict in the checkpointer only once the audit row is
        # staged in the same DB transaction: an audit failure must leave neither
        # the decision nor the run transition behind (fail-closed).
        try:
            graph.update_state(config, state_update)
        except Exception as exc:
            self.db.rollback()
            raise ValidationException(
                message="Impossible d'enregistrer la décision H3 dans le checkpointer.",
                code="H3_DECISION_PERSISTENCE_FAILED",
            ) from exc

        self.db.commit()
        self.db.refresh(run)

        logger.info(
            "Human Gate H3 arbitration recorded",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run.id),
                    "user_id": str(user_id) if user_id else None,
                    "decision": str(decision_request.decision),
                    "feedback": decision_request.feedback,
                    "current_phase": str(run.current_phase),
                    "status": str(run.status),
                }
            },
        )

        if run.status == InvestigationStatus.RUNNING:
            self._dispatch_step(run, user_id=user_id)
            self.db.refresh(run)

        return H3DecisionResponse(
            run_id=run.id,
            case_id=run.case_id,
            status=run.status,
            current_phase=run.current_phase,
            decision=decision_request.decision,
            message=message,
            phases=[PhaseOut.model_validate(p) for p in run.phases],
        )

    @staticmethod
    def _inject_runtime(**values: Any) -> None:
        """Merge transient dependencies into the graph runtime context.

        An LLM client is per-request: never let one left by an earlier call
        survive into a later report. Tests may still inject one explicitly.
        """
        context = dict(get_runtime_context())
        if "llm_client" not in values:
            context.pop("llm_client", None)
        context.update(values)
        set_runtime_context(context)

    def _restore_report_pseudonymizer(
        self,
        case_id: uuid.UUID,
        context: dict[str, Any],
        injected: Any | None = None,
    ) -> Any | None:
        """Restore the H3-approved pseudonym table, never silently create a new one."""
        from iryx.reporting.pseudonymizer import DeterministicPseudonymizer

        token = context.get("pseudonymization_token")
        if token is None:
            return injected
        pseudonymizer = injected
        try:
            if pseudonymizer is None:
                pseudonymizer = DeterministicPseudonymizer()
            try:
                current = pseudonymizer.export_token(case_id)
            except Exception:
                current = None
            if current != token:
                pseudonymizer.load_store(case_id, token)
            # Validate the restored store immediately.
            pseudonymizer.export_token(case_id)
        except Exception as exc:
            raise ReportGenerationFailedException(
                "Impossible de restaurer la table de pseudonymisation approuvée."
            ) from exc
        return pseudonymizer

    @staticmethod
    def _current_case_token(pseudonymizer: Any, case_id: uuid.UUID) -> str | None:
        """Read an existing case token without creating or mutating a store."""
        stores = getattr(pseudonymizer, "_stores", None)
        if not isinstance(stores, dict):
            return None
        store = stores.get(str(case_id)) or stores.get(case_id)
        if store is None:
            return None
        try:
            return str(store.export_token())
        except Exception:
            return None

    def _persist_pseudonymizer_token(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        token: str,
    ) -> dict[str, Any]:
        """Write the canonical pseudonym token to the checkpointer before reporting."""
        graph = build_investigation_graph(checkpointer=self.checkpointer)
        config = {"configurable": {"thread_id": str(run_id)}}
        try:
            snapshot = graph.get_state(config)
            values = dict(snapshot.values or {}) if snapshot else {}
            context = dict(values.get("context") or {})
            stored_token = context.get("pseudonymization_token")
            if stored_token is not None:
                if stored_token != token:
                    raise ReportGenerationFailedException(
                        "Le jeton de pseudonymisation approuvé ne peut pas être remplacé."
                    )
                stored_case_id = context.get("pseudonymization_case_id")
                if stored_case_id is not None and str(stored_case_id) != str(case_id):
                    raise ReportGenerationFailedException(
                        "Le jeton de pseudonymisation approuvé appartient à un autre dossier."
                    )
            context["pseudonymization_token"] = token
            context["pseudonymization_case_id"] = str(case_id)
            update: dict[str, Any] = {"context": _sanitize_context(context)}
            if not values:
                # No verdict is fabricated when an H3 preview precedes the first run.
                update.update(
                    {
                        "case_id": str(case_id),
                        "run_id": str(run_id),
                        "iteration_count": 0,
                        "error_count": 0,
                        "status": "running",
                        "current_phase": "gate_h3",
                    }
                )
            graph.update_state(config, update)
            return context
        except ReportGenerationFailedException:
            raise
        except Exception as exc:
            raise ReportGenerationFailedException(
                "Impossible de persister le jeton de pseudonymisation dans le checkpointer."
            ) from exc

    def get_anonymized_preview(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        *,
        user_id: uuid.UUID | None = None,
    ) -> AnonymizedPreviewOut:
        """Retourne un aperçu pseudonymisé de la synthèse du dossier avant la porte H3 (FR20)."""
        from iryx.analytics.models import Finding, FindingStatus
        from iryx.reporting.pseudonymizer import DeterministicPseudonymizer

        run = self.get_investigation_run(case_id=case_id, run_id=run_id)

        findings = self.db.scalars(
            select(Finding)
            .where(
                Finding.case_id == case_id,
                Finding.status != FindingStatus.REJECTED,
            )
            .order_by(Finding.created_at)
        ).all()

        sections = [
            f"[{finding.severity}] {finding.title}\n"
            f"Type : {finding.finding_type}\nStatut : {finding.status}"
            for finding in findings
        ]
        text = (
            "\n\n".join(sections)
            if sections
            else "Aucune conclusion disponible pour ce dossier."
        )

        existing_context = dict(get_runtime_context())
        injected = existing_context.get("pseudonymizer")
        graph = build_investigation_graph(checkpointer=self.checkpointer)
        config = {"configurable": {"thread_id": str(run_id)}}
        try:
            snapshot = graph.get_state(config)
            stored_token = dict((snapshot.values or {}).get("context") or {}).get(
                "pseudonymization_token"
            )
        except ReportGenerationFailedException:
            raise
        except Exception as exc:
            raise ReportGenerationFailedException(
                "Impossible de restaurer la table de pseudonymisation de l'aperçu."
            ) from exc

        pseudonymizer = injected
        if pseudonymizer is None:
            pseudonymizer = DeterministicPseudonymizer()
            try:
                if stored_token is not None:
                    pseudonymizer.load_store(case_id, stored_token)
            except Exception as exc:
                raise ReportGenerationFailedException(
                    "Impossible de restaurer la table de pseudonymisation de l'aperçu."
                ) from exc
        elif stored_token is not None:
            # An approved token is immutable: check before pseudonymizing so a
            # diverging shared store is never mutated for this case.
            current_token = self._current_case_token(pseudonymizer, case_id)
            if current_token is None:
                # A shared pseudonymizer without this case's table must restore the
                # approved table first, otherwise it would create a divergent one.
                try:
                    pseudonymizer.load_store(case_id, stored_token)
                except Exception as exc:
                    raise ReportGenerationFailedException(
                        "Impossible de restaurer la table de pseudonymisation de l'aperçu."
                    ) from exc
            elif current_token != stored_token:
                raise ReportGenerationFailedException(
                    "Le jeton de pseudonymisation approuvé ne peut pas être remplacé."
                )

        self._inject_runtime(
            db=self.db,
            user_id=user_id,
            pseudonymizer=pseudonymizer,
        )
        result = pseudonymizer.pseudonymize(text, case_id=str(case_id))
        token = pseudonymizer.export_token(case_id)
        if stored_token is not None and stored_token != token:
            raise ReportGenerationFailedException(
                "Le jeton de pseudonymisation approuvé ne peut pas être remplacé."
            )
        self._persist_pseudonymizer_token(case_id=case_id, run_id=run_id, token=token)

        return AnonymizedPreviewOut(
            run_id=run.id,
            case_id=run.case_id,
            anonymized_text=result.pseudonymized_text,
            entity_count=result.entity_count,
            has_entities=result.has_entities,
        )

    def complete_executor_phase(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        error_count: int = 0,
        *,
        progress: int | None = None,
        last_message: str | None = None,
        error_message: str | None = None,
        duration_ms: int | None = None,
    ) -> InvestigationRun:
        """Mark executor phase completed, increment error count, and transition to analyst."""
        run = self.db.scalar(
            select(InvestigationRun)
            .where(
                InvestigationRun.id == run_id,
                InvestigationRun.case_id == case_id,
            )
            .with_for_update()
        )
        if run is None:
            raise InvestigationNotFoundException(
                message=(
                    "La session d'investigation demandée n'existe pas ou "
                    "n'appartient pas à ce dossier."
                )
            )

        now = datetime.now(UTC)
        run.error_count += max(error_count, 0)
        run.current_phase = PhaseName.ANALYST
        run.status = InvestigationStatus.RUNNING
        run.updated_at = now

        # Close active executor phase if present and persist real telemetry
        active_phase = self.db.scalar(
            select(Phase)
            .where(
                Phase.investigation_run_id == run.id,
                Phase.phase_name.in_([PhaseName.EXECUTOR, PhaseName.EXECUTION]),
                Phase.status == PhaseStatus.ACTIVE,
            )
            .order_by(Phase.started_at.desc())
        )
        if active_phase is not None:
            active_phase.status = PhaseStatus.COMPLETED
            active_phase.completed_at = now
            active_phase.progress = (
                progress if progress is not None else (100 if error_count == 0 else 50)
            )
            if last_message is not None:
                active_phase.last_message = last_message[:512]
            if error_message is not None:
                active_phase.error_message = error_message[:2000]
            active_phase.duration_ms = (
                duration_ms
                if duration_ms is not None
                else max(0, int((now - _utc(active_phase.started_at)).total_seconds() * 1000))
            )

        # Open next phase: analyst with live initial message
        next_phase = Phase(
            id=uuid.uuid4(),
            investigation_run_id=run.id,
            phase_name=PhaseName.ANALYST,
            status=PhaseStatus.ACTIVE,
            progress=0,
            last_message="Analyse des observations forensiques...",
            started_at=now,
        )
        self.db.add(next_phase)
        self.db.commit()
        self.db.refresh(run)

        logger.info(
            "Executor phase completed; transitioned to analyst",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run_id),
                    "error_count": run.error_count,
                    "current_phase": str(run.current_phase),
                }
            },
        )
        return run

    def pause_at_executor(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        error_count: int = 0,
        *,
        progress: int | None = None,
        last_message: str | None = None,
        error_message: str | None = None,
        duration_ms: int | None = None,
    ) -> InvestigationRun:
        """Suspend investigation run during executor phase due to a blocking error."""
        run = self.db.scalar(
            select(InvestigationRun)
            .where(
                InvestigationRun.id == run_id,
                InvestigationRun.case_id == case_id,
            )
            .with_for_update()
        )
        if run is None:
            raise InvestigationNotFoundException(
                message=(
                    "La session d'investigation demandée n'existe pas ou "
                    "n'appartient pas à ce dossier."
                )
            )

        now = datetime.now(UTC)
        run.error_count += max(error_count, 0)
        run.status = InvestigationStatus.PAUSED
        run.current_phase = PhaseName.EXECUTOR
        run.updated_at = now

        active_phase = self.db.scalar(
            select(Phase)
            .where(
                Phase.investigation_run_id == run.id,
                Phase.phase_name.in_([PhaseName.EXECUTOR, PhaseName.EXECUTION]),
                Phase.status == PhaseStatus.ACTIVE,
            )
            .order_by(Phase.started_at.desc())
        )
        if active_phase is not None:
            if progress is not None:
                active_phase.progress = progress
            if last_message is not None:
                active_phase.last_message = last_message[:512]
            if error_message is not None:
                active_phase.error_message = error_message[:2000]
            if duration_ms is not None:
                active_phase.duration_ms = duration_ms

        self.db.commit()
        self.db.refresh(run)

        logger.warning(
            "Investigation run paused at executor due to blocking error",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run_id),
                    "error_count": run.error_count,
                    "status": str(run.status),
                }
            },
        )
        return run

    def fail_executor_phase(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        error_count: int = 0,
        *,
        last_message: str | None = None,
        error_message: str | None = None,
        duration_ms: int | None = None,
    ) -> InvestigationRun:
        """Mark executor phase and run as FAILED when zero plan steps succeeded."""
        run = self.db.scalar(
            select(InvestigationRun)
            .where(
                InvestigationRun.id == run_id,
                InvestigationRun.case_id == case_id,
            )
            .with_for_update()
        )
        if run is None:
            raise InvestigationNotFoundException(
                message=(
                    "La session d'investigation demandée n'existe pas ou "
                    "n'appartient pas à ce dossier."
                )
            )

        now = datetime.now(UTC)
        run.error_count += max(error_count, 0)
        run.status = InvestigationStatus.FAILED
        run.current_phase = PhaseName.EXECUTOR
        run.updated_at = now

        active_phase = self.db.scalar(
            select(Phase)
            .where(
                Phase.investigation_run_id == run.id,
                Phase.phase_name.in_([PhaseName.EXECUTOR, PhaseName.EXECUTION]),
                Phase.status == PhaseStatus.ACTIVE,
            )
            .order_by(Phase.started_at.desc())
        )
        if active_phase is not None:
            active_phase.status = PhaseStatus.FAILED
            active_phase.completed_at = now
            active_phase.progress = 0
            if last_message is not None:
                active_phase.last_message = last_message[:512]
            if error_message is not None:
                active_phase.error_message = error_message[:2000]
            active_phase.duration_ms = (
                duration_ms
                if duration_ms is not None
                else max(0, int((now - _utc(active_phase.started_at)).total_seconds() * 1000))
            )

        self.db.commit()
        self.db.refresh(run)

        logger.error(
            "Investigation run failed at executor (0 steps succeeded)",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run_id),
                    "error_count": run.error_count,
                    "status": str(run.status),
                }
            },
        )
        return run

    @staticmethod
    def _resolve_resume_target(
        phase_str: str,
        *,
        h1_decided: bool = False,
        h2_decided: bool = False,
        h3_decided: bool = False,
    ) -> str:
        """Map a DB or snapshot phase name to the exact LangGraph entry node."""
        normalized = phase_str.strip().lower()
        mapping = {
            "triage": "triage",
            "planner": "planner",
            "planning": "planner",
            "gate_h1": "gate_h1",
            "waiting_h1": "executor" if h1_decided else "gate_h1",
            "executor": "executor",
            "execution": "executor",
            "analyst": "analyst",
            "analysis": "analyst",
            "verifier": "verifier",
            "verification": "verifier",
            "gate_h2": "gate_h2",
            "waiting_h2": "gate_h3" if h2_decided else "gate_h2",
            "gate_h3": "reporting" if h3_decided else "gate_h3",
            "waiting_h3": "reporting" if h3_decided else "gate_h3",
            "pseudonymization": "gate_h3",
            "reporting": "reporting" if h3_decided else "gate_h3",
        }
        return mapping.get(normalized, "triage")

    @staticmethod
    def _are_equivalent_phases(active_name: str, target_name: str) -> bool:
        """Treat gate_hX active rows and waiting_hX run phases as the same gate stage."""
        if active_name == target_name:
            return True
        gate_pairs = {
            ("gate_h1", "waiting_h1"),
            ("gate_h2", "waiting_h2"),
            ("gate_h3", "waiting_h3"),
        }
        return (active_name, target_name) in gate_pairs

    def resume_investigation(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        user_id: uuid.UUID | None = None,
    ) -> InvestigationRun:
        """Resume an interrupted or paused investigation session from its checkpoint.

        Acquires short row-level locks on InvestigationRun during state validation and
        reconciliation (without holding DB row locks across slow LLM/tool calls).
        Rejects terminal sessions (HTTP 400) and undecided waiting human gates (HTTP 409).
        """
        run = self.db.scalar(
            select(InvestigationRun)
            .where(
                InvestigationRun.id == run_id,
                InvestigationRun.case_id == case_id,
            )
            .with_for_update()
        )
        if run is None:
            raise InvestigationNotFoundException(
                message=(
                    "La session d'investigation demandée n'existe pas ou "
                    "n'appartient pas à ce dossier."
                )
            )

        if run.status in (InvestigationStatus.COMPLETED, InvestigationStatus.FAILED):
            msg = (
                f"Impossible de reprendre une session d'investigation terminée ou échouée "
                f"(statut : '{run.status}')."
            )
            raise CannotResumeTerminatedSessionException(
                message=msg,
                code="CANNOT_RESUME_TERMINATED_SESSION",
            )

        # Build graph with configured checkpointer
        graph = build_investigation_graph(checkpointer=self.checkpointer)
        config = {"configurable": {"thread_id": str(run.id)}}

        # Retrieve state snapshot from checkpointer
        state_snapshot = graph.get_state(config)
        snapshot_values = dict(state_snapshot.values or {}) if state_snapshot else {}
        snapshot_context = dict(snapshot_values.get("context") or {})

        h1_decided = bool(
            snapshot_values.get("h1_approved") or snapshot_values.get("h1_rejected")
        )
        h2_decided = bool(
            snapshot_values.get("h2_approved") or snapshot_values.get("h2_rejected")
        )
        h3_decided = bool(
            snapshot_values.get("h3_approved") is True
            or verdict_flag(snapshot_values.get("h3_rejected"))
            or verdict_flag(snapshot_context.get("local_report_mode"))
        )

        # Guard: refuse /resume while waiting for an explicit human decision at a gate (HTTP 409)
        phase_str = str(run.current_phase)
        if run.status == InvestigationStatus.PAUSED:
            if phase_str in (PhaseName.WAITING_H1, "waiting_h1") and not h1_decided:
                raise GateActionRequiredException(
                    message=(
                        "Validation humaine requise à la porte H1 avant de poursuivre "
                        "(utilisez l'étape Plan H1)."
                    )
                )
            if phase_str in (PhaseName.WAITING_H2, "waiting_h2") and not h2_decided:
                raise GateActionRequiredException(
                    message=(
                        "Validation des constats requise à la porte H2 avant de poursuivre "
                        "(utilisez l'étape Revue H2/H3)."
                    )
                )
            if phase_str in (PhaseName.WAITING_H3, "waiting_h3") and not h3_decided:
                raise GateActionRequiredException(
                    message=(
                        "Décision de confidentialité requise à la porte H3 avant la génération "
                        "du rapport (utilisez l'étape Revue H2/H3)."
                    )
                )

        run_case_id = run.case_id
        run_id_val = run.id
        run_status = run.status
        run_validated_plan = run.validated_plan
        run_iteration_count = run.iteration_count
        run_error_count = run.error_count

        # Release short row-level lock before slow LangGraph / LLM / tool execution
        self.db.commit()

        # Inject transient runtime context into graph
        from iryx.gateway.registry import get_tool_registry
        from iryx.gateway.runner import ToolRunner

        target_phase = str(snapshot_values.get("current_phase") or phase_str)
        reaches_reporting = target_phase in (PhaseName.REPORTING, "reporting") or (
            target_phase in ("gate_h3", PhaseName.GATE_H3, "waiting_h3", PhaseName.WAITING_H3)
            and snapshot_values.get("h3_approved") is True
        )
        pseudonymizer = None
        if reaches_reporting and snapshot_context.get("pseudonymization_token") is not None:
            pseudonymizer = self._restore_report_pseudonymizer(
                case_id=case_id,
                context=snapshot_context,
            )
            # A failed checkpointer write must abort before any report is generated.
            self._persist_pseudonymizer_token(
                case_id=case_id,
                run_id=run_id,
                token=str(snapshot_context["pseudonymization_token"]),
            )

        self._inject_runtime(
            db=self.db,
            tool_registry=get_tool_registry(),
            tool_runner=ToolRunner(db=self.db),
            user_id=user_id or snapshot_context.get("user_id"),
            pseudonymizer=pseudonymizer,
        )

        resume_target = self._resolve_resume_target(
            phase_str,
            h1_decided=h1_decided,
            h2_decided=h2_decided,
            h3_decided=h3_decided,
        )

        try:
            if state_snapshot and state_snapshot.values:
                state_update: dict[str, Any] = {
                    "resume_target": resume_target,
                }

                if phase_str in (PhaseName.PLANNER, PhaseName.PLANNING, "planner", "planning"):
                    state_update["plan"] = None
                    state_update["h1_approved"] = False
                    state_update["h1_rejected"] = False
                    state_update["return_to_planner"] = False
                    state_update["current_phase"] = "planner"
                    state_update["status"] = "running"
                elif phase_str in (PhaseName.EXECUTOR, PhaseName.EXECUTION):
                    state_update["h1_approved"] = True
                    state_update["current_phase"] = "executor"
                    state_update["status"] = "running"
                    if run_validated_plan is not None:
                        state_update["plan"] = run_validated_plan
                elif phase_str in (PhaseName.ANALYST, PhaseName.ANALYSIS):
                    state_update["h1_approved"] = True
                    state_update["current_phase"] = "analyst"
                    state_update["status"] = "running"
                elif phase_str in (PhaseName.VERIFIER, PhaseName.VERIFICATION):
                    state_update["h1_approved"] = True
                    state_update["current_phase"] = "verifier"
                    state_update["status"] = "running"
                elif phase_str in (
                    PhaseName.GATE_H2,
                    PhaseName.WAITING_H2,
                    "gate_h2",
                    "waiting_h2",
                ):
                    state_update["h1_approved"] = True
                    state_update["h2_approved"] = h2_decided or True
                    state_update["current_phase"] = "gate_h3"
                    state_update["resume_target"] = "gate_h3"
                    state_update["status"] = "running"
                elif phase_str in (
                    PhaseName.GATE_H3,
                    PhaseName.WAITING_H3,
                    PhaseName.PSEUDONYMIZATION,
                    "gate_h3",
                    "waiting_h3",
                    "pseudonymization",
                ):
                    state_update["h1_approved"] = True
                    state_update["h2_approved"] = True
                    state_update["current_phase"] = "reporting" if h3_decided else "gate_h3"
                    state_update["status"] = "running"
                    if run_validated_plan is not None:
                        state_update["plan"] = run_validated_plan
                elif phase_str in (PhaseName.REPORTING, "reporting"):
                    state_update["h1_approved"] = True
                    state_update["h2_approved"] = True
                    # Sans verdict H3 enregistré, on repasse par la porte au lieu
                    # de réapprouver implicitement un envoi vers un LLM externe.
                    state_update["current_phase"] = "reporting" if h3_decided else "gate_h3"
                    state_update["resume_target"] = "reporting" if h3_decided else "gate_h3"
                    state_update["status"] = "running"
                    if run_validated_plan is not None:
                        state_update["plan"] = run_validated_plan

                result = graph.invoke(state_update, config=config)
            else:
                run_status_str = (
                    "running" if run_status == InvestigationStatus.RUNNING else str(run_status)
                )
                initial_state: dict[str, Any] = {
                    "case_id": str(run_case_id),
                    "run_id": str(run_id_val),
                    "status": run_status_str,
                    "current_phase": phase_str,
                    "resume_target": resume_target,
                    "iteration_count": run_iteration_count,
                    "error_count": run_error_count,
                    "plan": run_validated_plan,
                }
                if phase_str in (PhaseName.PLANNER, PhaseName.PLANNING, "planner", "planning"):
                    initial_state["plan"] = None
                    initial_state["h1_approved"] = False
                    initial_state["h1_rejected"] = False
                    initial_state["return_to_planner"] = False
                elif phase_str in (
                    PhaseName.EXECUTOR,
                    PhaseName.EXECUTION,
                    PhaseName.ANALYST,
                    PhaseName.ANALYSIS,
                    PhaseName.VERIFIER,
                    PhaseName.VERIFICATION,
                ):
                    initial_state["h1_approved"] = True
                elif phase_str in (
                    PhaseName.GATE_H2,
                    PhaseName.WAITING_H2,
                    "gate_h2",
                    "waiting_h2",
                ):
                    initial_state["h1_approved"] = True
                    initial_state["h2_approved"] = True
                    initial_state["resume_target"] = "gate_h3"
                elif phase_str in (
                    PhaseName.GATE_H3,
                    PhaseName.WAITING_H3,
                    PhaseName.PSEUDONYMIZATION,
                    "gate_h3",
                    "waiting_h3",
                    "pseudonymization",
                    PhaseName.REPORTING,
                    "reporting",
                ):
                    initial_state["h1_approved"] = True
                    initial_state["h2_approved"] = True
                    initial_state["plan"] = run_validated_plan
                    # Aucun verdict H3 dans le checkpointer : le graphe doit
                    # s'arrêter à la porte et attendre l'arbitrage humain.

                result = graph.invoke(initial_state, config=config)
        finally:
            set_runtime_context({})

        now = datetime.now(UTC)
        new_phase_str = str(result.get("current_phase", phase_str))
        new_status_str = str(result.get("status", "running"))

        run = self.db.scalar(
            select(InvestigationRun)
            .where(
                InvestigationRun.id == run_id,
                InvestigationRun.case_id == case_id,
            )
            .with_for_update()
        )
        if run is None:
            raise InvestigationNotFoundException()

        run.current_phase = new_phase_str
        if new_status_str in ("running", "paused", "completed", "failed", "pending"):
            run.status = InvestigationStatus(new_status_str)
        run.error_count = result.get("error_count", run.error_count)
        run.updated_at = now

        if result.get("plan") is not None and run.validated_plan is None:
            run.validated_plan = result["plan"]

        # Synchronize Phase history cleanly without duplicating gate_hX / waiting_hX rows
        active_phase = self.db.scalar(
            select(Phase)
            .where(
                Phase.investigation_run_id == run.id,
                Phase.status == PhaseStatus.ACTIVE,
            )
            .order_by(Phase.started_at.desc())
        )
        if run.status == InvestigationStatus.COMPLETED:
            if active_phase is not None:
                active_phase.status = PhaseStatus.COMPLETED
                active_phase.completed_at = now
                if active_phase.progress is None:
                    active_phase.progress = 100
                if active_phase.duration_ms is None:
                    active_phase.duration_ms = max(
                        0, int((now - _utc(active_phase.started_at)).total_seconds() * 1000)
                    )
        elif run.status == InvestigationStatus.FAILED:
            if active_phase is not None:
                active_phase.status = PhaseStatus.FAILED
                active_phase.completed_at = now
                errs = result.get("errors") or []
                if errs and not active_phase.error_message:
                    active_phase.error_message = "; ".join(str(e) for e in errs)[:2000]
                if active_phase.duration_ms is None:
                    active_phase.duration_ms = max(
                        0, int((now - _utc(active_phase.started_at)).total_seconds() * 1000)
                    )
        elif active_phase is not None and not self._are_equivalent_phases(
            active_phase.phase_name, new_phase_str
        ):
            active_phase.status = PhaseStatus.COMPLETED
            active_phase.completed_at = now
            if active_phase.progress is None:
                active_phase.progress = 100
            if active_phase.duration_ms is None:
                active_phase.duration_ms = max(
                    0, int((now - _utc(active_phase.started_at)).total_seconds() * 1000)
                )
            next_phase = Phase(
                id=uuid.uuid4(),
                investigation_run_id=run.id,
                phase_name=new_phase_str,
                status=PhaseStatus.ACTIVE,
                started_at=now,
            )
            self.db.add(next_phase)

        self.db.commit()
        self.db.refresh(run)

        logger.info(
            "Investigation run resumed successfully",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run.id),
                    "current_phase": str(run.current_phase),
                    "status": str(run.status),
                }
            },
        )
        return self.get_investigation_run(case_id=case_id, run_id=run.id)
