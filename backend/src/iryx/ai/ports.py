"""Abstract AI ports and protocols adhering to DIP and ISP."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Protocol, runtime_checkable

if TYPE_CHECKING:
    from iryx.ai.schemas import LLMMessage, LLMResponse, LLMRole


@runtime_checkable
class LLMClientPort(Protocol):
    """Minimal abstract interface consumed by IRYX orchestration and reporting agents.

    Agents depend exclusively on this port (Dependency Inversion Principle), never on a
    concrete HTTP client or third-party SDK.
    """

    @property
    def role(self) -> LLMRole:
        """Configured agent role."""
        ...

    def for_role(self, role: LLMRole | str) -> LLMClientPort:
        """Return a client scoped to another agent role."""
        ...

    async def complete(
        self,
        messages: list[LLMMessage | dict[str, Any]] | None,
        temperature: float = 0.0,
        max_tokens: int | None = None,
        response_format: dict[str, Any] | None = None,
        model: str | None = None,
    ) -> LLMResponse:
        """Execute a chat completion request and return a normalized LLMResponse."""
        ...


@runtime_checkable
class LLMClientFactory(Protocol):
    """Abstract factory resolving an LLMClientPort for a requested agent role."""

    def __call__(self, role: LLMRole) -> LLMClientPort:
        """Return an LLMClientPort instance configured for the given role."""
        ...


@runtime_checkable
class ModelParameterPolicy(Protocol):
    """Strategy interface adapting request kwargs to model-family constraints (OCP)."""

    def supports(self, model: str) -> bool:
        """Return True if this policy applies to the target model identifier."""
        ...

    def adapt_kwargs(self, model: str, kwargs: dict[str, Any]) -> dict[str, Any]:
        """Return adapted chat completion kwargs without mutating the caller's dict."""
        ...
