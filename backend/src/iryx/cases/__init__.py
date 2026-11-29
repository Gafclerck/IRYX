"""IRYX Cases Domain Package."""

import importlib
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from iryx.cases.dependencies import require_case_role, verify_case_access
    from iryx.cases.models import Case, CaseStatus
    from iryx.cases.router import router

_EXPORTS: dict[str, str] = {
    "Case": "iryx.cases.models",
    "CaseStatus": "iryx.cases.models",
    "require_case_role": "iryx.cases.dependencies",
    "router": "iryx.cases.router",
    "verify_case_access": "iryx.cases.dependencies",
}

__all__ = [
    "Case",
    "CaseStatus",
    "require_case_role",
    "router",
    "verify_case_access",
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
