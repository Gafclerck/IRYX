"""IRYX Analytics Package."""

import importlib
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from iryx.analytics.correlator import TimelineCorrelator
    from iryx.analytics.models import (
        Finding,
        FindingConfidence,
        FindingSeverity,
        FindingStatus,
        FindingType,
        Observation,
        UUIDList,
    )
    from iryx.analytics.router import router
    from iryx.analytics.schemas import (
        CorrelationGroupOut,
        FindingBase,
        FindingCreate,
        FindingListResponse,
        FindingOut,
        FindingReview,
        FindingUpdate,
        TimelineCorrelationsResponse,
        TimelineEventOut,
        TimelineFactBase,
        TimelineFilterParams,
        TimelineFindingRef,
        TimelineListResponse,
        TimelineProjectionResponse,
        UndatedFactOut,
    )
    from iryx.analytics.services import (
        FindingService,
        TimelineService,
        extract_technical_summary,
    )

_EXPORTS: dict[str, str] = {
    "CorrelationGroupOut": "iryx.analytics.schemas",
    "Finding": "iryx.analytics.models",
    "FindingBase": "iryx.analytics.schemas",
    "FindingConfidence": "iryx.analytics.models",
    "FindingCreate": "iryx.analytics.schemas",
    "FindingListResponse": "iryx.analytics.schemas",
    "FindingOut": "iryx.analytics.schemas",
    "FindingReview": "iryx.analytics.schemas",
    "FindingService": "iryx.analytics.services",
    "FindingSeverity": "iryx.analytics.models",
    "FindingStatus": "iryx.analytics.models",
    "FindingType": "iryx.analytics.models",
    "FindingUpdate": "iryx.analytics.schemas",
    "Observation": "iryx.analytics.models",
    "TimelineCorrelationsResponse": "iryx.analytics.schemas",
    "TimelineCorrelator": "iryx.analytics.correlator",
    "TimelineEventOut": "iryx.analytics.schemas",
    "TimelineFactBase": "iryx.analytics.schemas",
    "TimelineFilterParams": "iryx.analytics.schemas",
    "TimelineFindingRef": "iryx.analytics.schemas",
    "TimelineListResponse": "iryx.analytics.schemas",
    "TimelineProjectionResponse": "iryx.analytics.schemas",
    "TimelineService": "iryx.analytics.services",
    "UUIDList": "iryx.analytics.models",
    "UndatedFactOut": "iryx.analytics.schemas",
    "extract_technical_summary": "iryx.analytics.services",
    "router": "iryx.analytics.router",
}

__all__ = [
    "CorrelationGroupOut",
    "Finding",
    "FindingBase",
    "FindingConfidence",
    "FindingCreate",
    "FindingListResponse",
    "FindingOut",
    "FindingReview",
    "FindingService",
    "FindingSeverity",
    "FindingStatus",
    "FindingType",
    "FindingUpdate",
    "Observation",
    "TimelineCorrelationsResponse",
    "TimelineCorrelator",
    "TimelineEventOut",
    "TimelineFactBase",
    "TimelineFilterParams",
    "TimelineFindingRef",
    "TimelineListResponse",
    "TimelineProjectionResponse",
    "TimelineService",
    "UUIDList",
    "UndatedFactOut",
    "extract_technical_summary",
    "router",
]


def __getattr__(name: str) -> Any:
    module_path = _EXPORTS.get(name)
    if module_path is None:
        raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
    value = getattr(importlib.import_module(module_path), name)
    globals()[name] = value
    return value


def __dir__() -> list[str]:
    return sorted(__all__)
