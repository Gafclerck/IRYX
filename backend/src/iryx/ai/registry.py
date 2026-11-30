"""Role configuration resolution and extensible LLM provider registry (OCP/DIP)."""

from __future__ import annotations

from collections.abc import Callable
from typing import TYPE_CHECKING, Any

from pydantic import BaseModel, ConfigDict

from iryx.ai.ports import LLMClientPort
from iryx.ai.schemas import LLMRole
from iryx.core.config import Settings, get_settings

if TYPE_CHECKING:
    from iryx.ai.policies import ModelPolicyRegistry

ProviderBuilder = Callable[["LLMRoleConfig", Settings], LLMClientPort]


class LLMRoleConfig(BaseModel):
    """Immutable, role-resolved LLM connection and model configuration."""

    model_config = ConfigDict(frozen=True)

    role: LLMRole
    provider: str
    base_url: str
    api_key: str
    model: str
    timeout_seconds: float
    max_retries: int

    def __repr__(self) -> str:
        """Mask API key in repr output (NFR-SEC-06)."""
        return (
            f"LLMRoleConfig(role={self.role.value!r}, provider={self.provider!r}, "
            f"model={self.model!r}, base_url={self.base_url!r}, api_key='***')"
        )

    def __str__(self) -> str:
        """Safe string summary without credentials."""
        return (
            f"LLMRoleConfig(role={self.role.value}, "
            f"provider={self.provider}, model={self.model})"
        )


def _normalize_role(role: LLMRole | str | None) -> LLMRole:
    if role is None:
        return LLMRole.PLANNER
    return LLMRole(role) if isinstance(role, str) else role


def resolve_role_config(
    role: LLMRole | str | None = LLMRole.PLANNER,
    settings: Settings | None = None,
) -> LLMRoleConfig:
    """Resolve role-specific LLM configuration dynamically without closed role switches."""
    resolved_settings = settings or get_settings()
    role_enum = _normalize_role(role)
    prefix = role_enum.value

    provider = getattr(resolved_settings, f"{prefix}_provider", None) or getattr(
        resolved_settings, "llm_provider", "openai_compatible"
    )
    base_url = getattr(resolved_settings, f"{prefix}_api_base", None) or (
        resolved_settings.openai_api_base
    )
    api_key = getattr(resolved_settings, f"{prefix}_api_key", None) or (
        resolved_settings.openai_api_key
    )
    model = getattr(resolved_settings, f"{prefix}_model", None) or resolved_settings.planner_model
    timeout_val = getattr(resolved_settings, f"{prefix}_timeout_seconds", None)
    if timeout_val is None:
        timeout_val = resolved_settings.llm_timeout_seconds

    return LLMRoleConfig(
        role=role_enum,
        provider=str(provider).strip().lower() or "openai_compatible",
        base_url=str(base_url),
        api_key=str(api_key),
        model=str(model),
        timeout_seconds=float(timeout_val),
        max_retries=int(resolved_settings.llm_max_retries),
    )


def _build_openai_compatible_client(
    config: LLMRoleConfig,
    settings: Settings,
    *,
    policy_registry: ModelPolicyRegistry | None = None,
) -> LLMClientPort:
    from iryx.ai.client import UnifiedLLMClient

    return UnifiedLLMClient(
        role=config.role,
        settings=settings,
        base_url=config.base_url,
        api_key=config.api_key,
        model=config.model,
        timeout=config.timeout_seconds,
        max_retries=config.max_retries,
        policy_registry=policy_registry,
    )


class LLMProviderRegistry:
    """Extensible provider factory registry adhering to Open/Closed Principle."""

    def __init__(self) -> None:
        self._builders: dict[str, ProviderBuilder] = {}

    def register(self, provider_name: str, builder: ProviderBuilder) -> None:
        """Register a provider builder under a normalized identifier."""
        key = provider_name.strip().lower()
        if not key:
            raise ValueError("Provider name cannot be empty.")
        self._builders[key] = builder

    def is_registered(self, provider_name: str) -> bool:
        """Return True if a builder exists for the given provider name."""
        return provider_name.strip().lower() in self._builders

    def list_providers(self) -> list[str]:
        """Return registered provider identifiers in sorted order."""
        return sorted(self._builders.keys())

    def create(
        self,
        role: LLMRole | str | None = LLMRole.PLANNER,
        *,
        settings: Settings | None = None,
        config: LLMRoleConfig | None = None,
        **builder_kwargs: Any,
    ) -> LLMClientPort:
        """Instantiate an LLMClientPort for the resolved role configuration."""
        resolved_settings = settings or get_settings()
        role_config = config or resolve_role_config(role, settings=resolved_settings)
        provider_key = role_config.provider.strip().lower()
        builder = self._builders.get(provider_key)
        if builder is None:
            raise ValueError(
                f"Fournisseur LLM non enregistré : '{role_config.provider}'. "
                f"Fournisseurs disponibles : {self.list_providers()}"
            )
        if builder_kwargs:
            return builder(role_config, resolved_settings, **builder_kwargs)
        return builder(role_config, resolved_settings)


default_provider_registry = LLMProviderRegistry()
for _alias in ("openai_compatible", "openai", "rodiumai", "groq", "ollama", "vllm", "lmstudio"):
    default_provider_registry.register(_alias, _build_openai_compatible_client)


def get_provider_registry() -> LLMProviderRegistry:
    """Return the shared default LLM provider registry."""
    return default_provider_registry


def get_llm_client(
    role: LLMRole | str = LLMRole.PLANNER,
    *,
    settings: Settings | None = None,
) -> LLMClientPort:
    """Dependency factory returning an LLMClientPort configured for the given role."""
    return default_provider_registry.create(role=role, settings=settings)
