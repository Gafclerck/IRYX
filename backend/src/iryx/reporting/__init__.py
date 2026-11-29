"""Paquet IRYX Reporting (Story 8.1 et suivantes).

Expose la pseudonymisation, le compilateur scellé, l'agent Rapporteur et le
service de génération comme points d'entrée stables pour l'orchestrateur.
"""

import importlib
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from iryx.reporting.compiler import (
        CompiledReport,
        ReportCompiler,
        compile_report,
        render_json,
        render_markdown,
        sha256_text,
    )
    from iryx.reporting.models import LowercaseHex64Check, Report
    from iryx.reporting.pseudonymizer import (
        SUPPORTED_ENTITY_TYPES,
        CasePseudonymStore,
        DeterministicPseudonymizer,
        PseudonymStoreError,
    )
    from iryx.reporting.rapporteur_agent import RapporteurAgent
    from iryx.reporting.schemas import (
        CANONICAL_SECTION_KEYS,
        CANONICAL_SECTION_TITLES,
        DetectedEntityInfo,
        PseudonymizeRequest,
        PseudonymizeResult,
        ReportContent,
        ReportFormat,
        ReportListResponse,
        ReportOut,
        ReportSection,
        ReportStatus,
    )
    from iryx.reporting.services import ReportService

_EXPORTS: dict[str, str] = {
    "CANONICAL_SECTION_KEYS": "iryx.reporting.schemas",
    "CANONICAL_SECTION_TITLES": "iryx.reporting.schemas",
    "CasePseudonymStore": "iryx.reporting.pseudonymizer",
    "CompiledReport": "iryx.reporting.compiler",
    "DetectedEntityInfo": "iryx.reporting.schemas",
    "DeterministicPseudonymizer": "iryx.reporting.pseudonymizer",
    "LowercaseHex64Check": "iryx.reporting.models",
    "PseudonymizeRequest": "iryx.reporting.schemas",
    "PseudonymizeResult": "iryx.reporting.schemas",
    "PseudonymStoreError": "iryx.reporting.pseudonymizer",
    "RapporteurAgent": "iryx.reporting.rapporteur_agent",
    "Report": "iryx.reporting.models",
    "ReportCompiler": "iryx.reporting.compiler",
    "ReportContent": "iryx.reporting.schemas",
    "ReportFormat": "iryx.reporting.schemas",
    "ReportListResponse": "iryx.reporting.schemas",
    "ReportOut": "iryx.reporting.schemas",
    "ReportSection": "iryx.reporting.schemas",
    "ReportService": "iryx.reporting.services",
    "ReportStatus": "iryx.reporting.schemas",
    "SUPPORTED_ENTITY_TYPES": "iryx.reporting.pseudonymizer",
    "compile_report": "iryx.reporting.compiler",
    "render_json": "iryx.reporting.compiler",
    "render_markdown": "iryx.reporting.compiler",
    "sha256_text": "iryx.reporting.compiler",
}

__all__ = [
    "CANONICAL_SECTION_KEYS",
    "CANONICAL_SECTION_TITLES",
    "CasePseudonymStore",
    "CompiledReport",
    "DetectedEntityInfo",
    "DeterministicPseudonymizer",
    "LowercaseHex64Check",
    "PseudonymizeRequest",
    "PseudonymizeResult",
    "PseudonymStoreError",
    "RapporteurAgent",
    "Report",
    "ReportCompiler",
    "ReportContent",
    "ReportFormat",
    "ReportListResponse",
    "ReportOut",
    "ReportSection",
    "ReportService",
    "ReportStatus",
    "SUPPORTED_ENTITY_TYPES",
    "compile_report",
    "render_json",
    "render_markdown",
    "sha256_text",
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
