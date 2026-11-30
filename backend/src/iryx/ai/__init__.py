"""IRYX AI Module Exports (ADR-0003, Story 5.1)."""

from iryx.ai.client import UnifiedLLMClient
from iryx.ai.policies import (
    DefaultOpenAICompatiblePolicy,
    ModelPolicyRegistry,
    ReasoningModelPolicy,
    get_model_policy_registry,
)
from iryx.ai.ports import LLMClientFactory, LLMClientPort, ModelParameterPolicy
from iryx.ai.prompts import (
    FORENSIC_DATA_CLOSE_TAG,
    FORENSIC_DATA_OPEN_TAG,
    SYSTEM_ANTI_INJECTION_INSTRUCTION,
    build_system_prompt,
    wrap_forensic_data,
)
from iryx.ai.registry import (
    LLMProviderRegistry,
    LLMRoleConfig,
    get_llm_client,
    get_provider_registry,
    resolve_role_config,
)
from iryx.ai.schemas import LLMMessage, LLMRequest, LLMResponse, LLMRole
from iryx.core.exceptions import LLMServiceUnavailableException

__all__ = [
    "DefaultOpenAICompatiblePolicy",
    "FORENSIC_DATA_CLOSE_TAG",
    "FORENSIC_DATA_OPEN_TAG",
    "LLMClientFactory",
    "LLMClientPort",
    "LLMMessage",
    "LLMProviderRegistry",
    "LLMRequest",
    "LLMResponse",
    "LLMRole",
    "LLMRoleConfig",
    "LLMServiceUnavailableException",
    "ModelParameterPolicy",
    "ModelPolicyRegistry",
    "ReasoningModelPolicy",
    "SYSTEM_ANTI_INJECTION_INSTRUCTION",
    "UnifiedLLMClient",
    "build_system_prompt",
    "get_llm_client",
    "get_model_policy_registry",
    "get_provider_registry",
    "resolve_role_config",
    "wrap_forensic_data",
]
