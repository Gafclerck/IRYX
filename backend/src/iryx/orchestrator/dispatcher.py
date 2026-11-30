"""Investigation execution dispatchers decoupling API orchestration from Celery transport."""

from __future__ import annotations

import logging
import uuid
from typing import Protocol

from iryx.core.config import Settings, get_settings

logger = logging.getLogger("iryx.orchestrator.dispatcher")


class InvestigationDispatcher(Protocol):
    """Port for dispatching asynchronous investigation graph progression."""

    def dispatch(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        user_id: uuid.UUID | None = None,
    ) -> None:
        """Schedule asynchronous graph progression for an investigation run."""


class NoOpInvestigationDispatcher:
    """No-op dispatcher preserving deterministic synchronous control in unit tests."""

    def dispatch(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        user_id: uuid.UUID | None = None,
    ) -> None:
        """Skip background dispatch during isolated test execution."""
        logger.debug(
            "Skipping background investigation dispatch in test mode",
            extra={"context": {"case_id": str(case_id), "run_id": str(run_id)}},
        )


class CeleryInvestigationDispatcher:
    """Dispatcher publishing investigation steps to the Celery/Redis worker queue."""

    def dispatch(
        self,
        case_id: uuid.UUID,
        run_id: uuid.UUID,
        user_id: uuid.UUID | None = None,
    ) -> None:
        """Publish ``run_investigation_step`` to Celery."""
        from iryx.orchestrator.tasks import run_investigation_step

        user_id_str = str(user_id) if user_id is not None else None
        logger.info(
            "Dispatching investigation step to Celery worker",
            extra={
                "context": {
                    "case_id": str(case_id),
                    "run_id": str(run_id),
                    "user_id": user_id_str,
                }
            },
        )
        run_investigation_step.delay(str(case_id), str(run_id), user_id_str)


def get_investigation_dispatcher(
    settings: Settings | None = None,
) -> InvestigationDispatcher:
    """Select the investigation dispatcher for the active runtime environment."""
    resolved = settings or get_settings()
    if resolved.environment.strip().lower() == "test":
        return NoOpInvestigationDispatcher()
    return CeleryInvestigationDispatcher()
