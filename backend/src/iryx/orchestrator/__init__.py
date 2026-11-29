"""IRYX Investigation Orchestration Package."""

import importlib
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from iryx.orchestrator.analyst import (
        AnalystAgent,
        AnalystOutput,
        AnalystResult,
        ProposedFinding,
    )
    from iryx.orchestrator.checkpointer import (
        get_checkpointer,
        get_checkpointer_dependency,
        reset_memory_saver,
    )
    from iryx.orchestrator.executor import ExecutorAgent, ExecutorResult
    from iryx.orchestrator.graph import build_investigation_graph
    from iryx.orchestrator.models import (
        InvestigationRun,
        InvestigationStatus,
        Phase,
        PhaseName,
        PhaseStatus,
    )
    from iryx.orchestrator.planner import PlannerAgent, PlannerResult
    from iryx.orchestrator.schemas import (
        InvestigationPlan,
        InvestigationPlanStep,
        InvestigationRunCreate,
        InvestigationRunOut,
        PhaseOut,
    )
    from iryx.orchestrator.services import InvestigationService
    from iryx.orchestrator.state import InvestigationState
    from iryx.orchestrator.verifier import (
        FindingVerificationDetail,
        FindingVerifier,
        VerificationResult,
        VerificationStatus,
    )

_EXPORTS: dict[str, str] = {
    "AnalystAgent": "iryx.orchestrator.analyst",
    "AnalystOutput": "iryx.orchestrator.analyst",
    "AnalystResult": "iryx.orchestrator.analyst",
    "ExecutorAgent": "iryx.orchestrator.executor",
    "ExecutorResult": "iryx.orchestrator.executor",
    "FindingVerificationDetail": "iryx.orchestrator.verifier",
    "FindingVerifier": "iryx.orchestrator.verifier",
    "InvestigationPlan": "iryx.orchestrator.schemas",
    "InvestigationPlanStep": "iryx.orchestrator.schemas",
    "InvestigationRun": "iryx.orchestrator.models",
    "InvestigationRunCreate": "iryx.orchestrator.schemas",
    "InvestigationRunOut": "iryx.orchestrator.schemas",
    "InvestigationService": "iryx.orchestrator.services",
    "InvestigationState": "iryx.orchestrator.state",
    "InvestigationStatus": "iryx.orchestrator.models",
    "Phase": "iryx.orchestrator.models",
    "PhaseName": "iryx.orchestrator.models",
    "PhaseOut": "iryx.orchestrator.schemas",
    "PhaseStatus": "iryx.orchestrator.models",
    "PlannerAgent": "iryx.orchestrator.planner",
    "PlannerResult": "iryx.orchestrator.planner",
    "ProposedFinding": "iryx.orchestrator.analyst",
    "VerificationResult": "iryx.orchestrator.verifier",
    "VerificationStatus": "iryx.orchestrator.verifier",
    "build_investigation_graph": "iryx.orchestrator.graph",
    "get_checkpointer": "iryx.orchestrator.checkpointer",
    "get_checkpointer_dependency": "iryx.orchestrator.checkpointer",
    "reset_memory_saver": "iryx.orchestrator.checkpointer",
}

__all__ = [
    "AnalystAgent",
    "AnalystOutput",
    "AnalystResult",
    "ExecutorAgent",
    "ExecutorResult",
    "FindingVerificationDetail",
    "FindingVerifier",
    "InvestigationPlan",
    "InvestigationPlanStep",
    "InvestigationRun",
    "InvestigationRunCreate",
    "InvestigationRunOut",
    "InvestigationService",
    "InvestigationState",
    "InvestigationStatus",
    "Phase",
    "PhaseName",
    "PhaseOut",
    "PhaseStatus",
    "PlannerAgent",
    "PlannerResult",
    "ProposedFinding",
    "VerificationResult",
    "VerificationStatus",
    "build_investigation_graph",
    "get_checkpointer",
    "get_checkpointer_dependency",
    "reset_memory_saver",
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
