"""Celery tasks driving asynchronous LangGraph investigation progression."""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from celery.exceptions import SoftTimeLimitExceeded
from sqlalchemy import select

from iryx.core.celery_app import celery_app
from iryx.core.config import get_settings
from iryx.db.session import SessionLocal
from iryx.orchestrator.checkpointer import get_checkpointer
from iryx.orchestrator.models import InvestigationRun, InvestigationStatus, Phase, PhaseStatus

logger = logging.getLogger("iryx.orchestrator.tasks")
_settings = get_settings()


def _utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt


def _mark_run_failed(
    db: Any,
    run_uuid: uuid.UUID,
    error_message: str | None = None,
) -> None:
    """Atomically transition both InvestigationRun and any ACTIVE Phase rows to FAILED."""
    try:
        db.rollback()
        now = datetime.now(UTC)
        failed_run = db.get(InvestigationRun, run_uuid)
        if failed_run is not None and failed_run.status not in (
            InvestigationStatus.COMPLETED,
            InvestigationStatus.FAILED,
        ):
            failed_run.status = InvestigationStatus.FAILED
            failed_run.error_count += 1
            failed_run.updated_at = now

        # Guarantee no Phase remains stuck in ACTIVE ("EN COURS") when the session fails
        active_phases = list(
            db.scalars(
                select(Phase).where(
                    Phase.investigation_run_id == run_uuid,
                    Phase.status == PhaseStatus.ACTIVE,
                )
            ).all()
        )
        for active in active_phases:
            active.status = PhaseStatus.FAILED
            active.completed_at = now
            active.progress = 0
            if active.duration_ms is None and active.started_at is not None:
                active.duration_ms = max(
                    0, int((now - _utc(active.started_at)).total_seconds() * 1000)
                )
            if error_message:
                active.error_message = error_message[:2000]
                active.last_message = f"Échec : {error_message}"[:512]
            elif not active.error_message:
                active.error_message = "Exécution interrompue suite à une erreur interne."
                active.last_message = "Phase interrompue en erreur."

        db.commit()
    except Exception:
        logger.exception(
            "Failed to persist FAILED status after investigation task error",
            extra={"context": {"run_id": str(run_uuid)}},
        )


def execute_investigation_step_in_session(
    case_id_str: str,
    run_id_str: str,
    user_id_str: str | None = None,
) -> dict[str, Any]:
    """Execute one LangGraph progression cycle inside a dedicated DB session."""
    try:
        case_uuid = uuid.UUID(case_id_str)
        run_uuid = uuid.UUID(run_id_str)
        user_uuid = uuid.UUID(user_id_str) if user_id_str else None
    except (ValueError, TypeError, AttributeError) as exc:
        logger.error(
            "Invalid UUID received by investigation task",
            extra={
                "context": {
                    "case_id": case_id_str,
                    "run_id": run_id_str,
                    "error": str(exc),
                }
            },
        )
        return {"run_id": run_id_str, "status": "failed", "error": f"Invalid UUID: {exc}"}

    db = SessionLocal()
    try:
        run = db.get(InvestigationRun, run_uuid)
        if run is None or run.case_id != case_uuid:
            logger.warning(
                "Investigation run not found for async task",
                extra={"context": {"case_id": case_id_str, "run_id": run_id_str}},
            )
            return {"run_id": run_id_str, "status": "failed", "error": "InvestigationRun not found"}

        if run.status not in (InvestigationStatus.PENDING, InvestigationStatus.RUNNING):
            logger.info(
                "Skipping investigation step because run is not active",
                extra={
                    "context": {
                        "case_id": case_id_str,
                        "run_id": run_id_str,
                        "status": str(run.status),
                        "current_phase": str(run.current_phase),
                    }
                },
            )
            return {
                "run_id": run_id_str,
                "status": str(run.status),
                "current_phase": str(run.current_phase),
                "skipped": True,
            }

        logger.info(
            "Starting async investigation step execution",
            extra={
                "context": {
                    "case_id": case_id_str,
                    "run_id": run_id_str,
                    "current_phase": str(run.current_phase),
                }
            },
        )

        from iryx.orchestrator.services import InvestigationService

        service = InvestigationService(db=db, checkpointer=get_checkpointer())
        updated = service.resume_investigation(
            case_id=case_uuid,
            run_id=run_uuid,
            user_id=user_uuid,
        )
        return {
            "run_id": str(updated.id),
            "status": str(updated.status),
            "current_phase": str(updated.current_phase),
        }
    except SoftTimeLimitExceeded as exc:
        timeout_msg = (
            f"Délai maximal d'exécution de la tâche Celery dépassé "
            f"({_settings.celery_investigation_soft_time_limit}s)."
        )
        logger.error(
            "Investigation task exceeded Celery soft time limit",
            extra={
                "context": {
                    "case_id": case_id_str,
                    "run_id": run_id_str,
                    "soft_time_limit": _settings.celery_investigation_soft_time_limit,
                }
            },
        )
        _mark_run_failed(db, run_uuid, error_message=timeout_msg)
        return {
            "run_id": run_id_str,
            "status": "failed",
            "error": type(exc).__name__,
        }
    except Exception as exc:
        err_text = f"{type(exc).__name__}: {exc}"
        logger.error(
            "Unhandled error during async investigation step: %s",
            type(exc).__name__,
            extra={
                "context": {
                    "case_id": case_id_str,
                    "run_id": run_id_str,
                    "error": str(exc),
                }
            },
            exc_info=True,
        )
        _mark_run_failed(db, run_uuid, error_message=err_text)
        return {
            "run_id": run_id_str,
            "status": "failed",
            "error": type(exc).__name__,
        }
    finally:
        db.close()


@celery_app.task(
    name="iryx.orchestrator.tasks.run_investigation_step",
    soft_time_limit=_settings.celery_investigation_soft_time_limit,
    time_limit=_settings.celery_investigation_time_limit,
)
def run_investigation_step(
    case_id: str,
    run_id: str,
    user_id: str | None = None,
) -> dict[str, Any]:
    """Celery task advancing an active investigation run via LangGraph."""
    return execute_investigation_step_in_session(
        case_id_str=case_id,
        run_id_str=run_id,
        user_id_str=user_id,
    )
