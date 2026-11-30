"""Extensible model parameter adaptation policies (Open/Closed Principle)."""

from __future__ import annotations

from typing import Any

from iryx.ai.ports import ModelParameterPolicy


class DefaultOpenAICompatiblePolicy:
    """Pass-through policy for standard OpenAI-compatible chat models."""

    def supports(self, model: str) -> bool:
        """Apply as fallback to any model."""
        return True

    def adapt_kwargs(self, model: str, kwargs: dict[str, Any]) -> dict[str, Any]:
        """Return a shallow copy of kwargs unchanged."""
        del model
        return dict(kwargs)


class ReasoningModelPolicy:
    """Adapt parameters for OpenAI-style reasoning models (o1, o3, o4 families).

    Reasoning models reject fixed low temperatures (e.g. 0.0) and expect
    ``max_completion_tokens`` instead of ``max_tokens``.
    """

    _REASONING_PREFIXES: tuple[str, ...] = ("o1", "o3", "o4")

    @staticmethod
    def _model_slug(model: str) -> str:
        return model.rsplit("/", 1)[-1].strip().lower()

    def supports(self, model: str) -> bool:
        """Match bare or provider-prefixed reasoning model identifiers."""
        slug = self._model_slug(model)
        return any(
            slug == prefix or slug.startswith(f"{prefix}-")
            for prefix in self._REASONING_PREFIXES
        )

    def adapt_kwargs(self, model: str, kwargs: dict[str, Any]) -> dict[str, Any]:
        """Normalize temperature and token limit kwargs for reasoning models."""
        del model
        adapted = dict(kwargs)
        temp = adapted.get("temperature")
        if temp is not None and float(temp) != 1.0:
            adapted.pop("temperature", None)
        if "max_tokens" in adapted and "max_completion_tokens" not in adapted:
            adapted["max_completion_tokens"] = adapted.pop("max_tokens")
        return adapted


class ModelPolicyRegistry:
    """Ordered registry of ModelParameterPolicy strategies (OCP).

    New model families can register custom parameter adapters without modifying
    ``UnifiedLLMClient`` or any orchestrator/reporting agent.
    """

    def __init__(
        self,
        policies: list[ModelParameterPolicy] | None = None,
        fallback: ModelParameterPolicy | None = None,
    ) -> None:
        self._policies: list[ModelParameterPolicy] = list(policies or [])
        self._fallback: ModelParameterPolicy = fallback or DefaultOpenAICompatiblePolicy()

    def register(self, policy: ModelParameterPolicy) -> None:
        """Register a custom policy with highest matching precedence."""
        self._policies.insert(0, policy)

    def resolve(self, model: str) -> ModelParameterPolicy:
        """Return the first matching policy or the default pass-through fallback."""
        for policy in self._policies:
            if policy.supports(model):
                return policy
        return self._fallback

    def adapt(self, model: str, kwargs: dict[str, Any]) -> dict[str, Any]:
        """Adapt chat completion kwargs for the given model identifier."""
        return self.resolve(model).adapt_kwargs(model, kwargs)


default_policy_registry = ModelPolicyRegistry(
    policies=[ReasoningModelPolicy()],
)


def get_model_policy_registry() -> ModelPolicyRegistry:
    """Return the shared default model policy registry."""
    return default_policy_registry
