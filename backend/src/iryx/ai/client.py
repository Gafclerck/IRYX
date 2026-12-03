"""Unified OpenAI LLM Client with Tenacity Retries and Secret Masking (Story 5.1).

Conforms to ADR-0003, D-10, D-11, and NFR-SEC-06.
"""

import logging
import time
from typing import Any

import openai
from openai import AsyncOpenAI
from tenacity import (
    AsyncRetrying,
    RetryCallState,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from iryx.ai.policies import ModelPolicyRegistry, get_model_policy_registry
from iryx.ai.ports import LLMClientPort
from iryx.ai.registry import resolve_role_config
from iryx.ai.schemas import LLMMessage, LLMRequest, LLMResponse, LLMRole
from iryx.core.config import Settings, get_settings
from iryx.core.exceptions import LLMServiceUnavailableException

logger = logging.getLogger("iryx.ai.client")

# Transient errors eligible for automatic retry with exponential backoff
TRANSIENT_ERRORS = (
    openai.RateLimitError,  # HTTP 429
    openai.InternalServerError,  # HTTP 500, 502, 503, 504
    openai.APITimeoutError,  # Request timeout
    openai.APIConnectionError,  # Network connection failure
)


def _extract_message_content(message: Any) -> str:
    """Normalize text content from string, structured block lists, or single JSON tool calls."""
    if message is None:
        return ""
    raw_content = getattr(message, "content", None)
    if isinstance(raw_content, str):
        if raw_content.strip():
            return raw_content
    elif isinstance(raw_content, list):
        parts: list[str] = []
        for block in raw_content:
            if isinstance(block, str):
                if block.strip():
                    parts.append(block)
                continue
            block_type = (
                block.get("type") if isinstance(block, dict) else getattr(block, "type", None)
            )
            if isinstance(block_type, str) and block_type.lower() in (
                "thinking",
                "reasoning",
                "redacted_thinking",
            ):
                continue
            text = block.get("text") if isinstance(block, dict) else getattr(block, "text", None)
            if isinstance(text, dict):
                text = text.get("value")
            if isinstance(text, str) and text.strip():
                parts.append(text)
        if parts:
            return "\n".join(parts)

    # Some OpenAI-compatible gateways emulate json_object via a single tool call.
    tool_calls = getattr(message, "tool_calls", None)
    if isinstance(tool_calls, list) and len(tool_calls) == 1:
        call = tool_calls[0]
        func = call.get("function") if isinstance(call, dict) else getattr(call, "function", None)
        arguments = (
            func.get("arguments")
            if isinstance(func, dict)
            else getattr(func, "arguments", None)
        )
        if isinstance(arguments, str) and arguments.strip():
            return arguments

    return raw_content if isinstance(raw_content, str) else ""


def _log_retry_attempt(retry_state: RetryCallState) -> None:
    """Log retry warnings without exposing any API keys or confidential data."""
    exc = retry_state.outcome.exception() if retry_state.outcome else None
    exc_type = type(exc).__name__ if exc else "UnknownException"
    attempt = retry_state.attempt_number
    sleep_time = retry_state.next_action.sleep if retry_state.next_action else 0.0

    logger.warning(
        "LLM transient error encountered (attempt %d): %s. Retrying in %.1fs...",
        attempt,
        exc_type,
        sleep_time,
    )


class UnifiedLLMClient:
    """Unified OpenAI-compatible asynchronous client implementing LLMClientPort.

    Configured dynamically per agent role via ``resolve_role_config`` with Tenacity
    exponential backoff retries, extensible model parameter policies, strict secret
    masking, and translation to LLMServiceUnavailableException on failure.
    """

    def __init__(
        self,
        role: LLMRole | str | None = LLMRole.PLANNER,
        settings: Settings | None = None,
        base_url: str | None = None,
        api_key: str | None = None,
        model: str | None = None,
        timeout: float | None = None,
        max_retries: int | None = None,
        retry_wait: Any | None = None,
        policy_registry: ModelPolicyRegistry | None = None,
    ) -> None:
        self._settings = settings or get_settings()
        self._role = (
            LLMRole.PLANNER
            if role is None
            else (LLMRole(role) if isinstance(role, str) else role)
        )
        self._explicit_base_url = base_url
        self._explicit_api_key = api_key
        self._explicit_timeout = float(timeout) if timeout is not None else None
        self._explicit_max_retries = int(max_retries) if max_retries is not None else None

        role_config = resolve_role_config(self._role, settings=self._settings)
        self._base_url = base_url or role_config.base_url
        self._api_key = api_key or role_config.api_key
        self._timeout = (
            float(timeout) if timeout is not None else role_config.timeout_seconds
        )
        self._max_retries = (
            int(max_retries) if max_retries is not None else role_config.max_retries
        )
        self._retry_wait = retry_wait
        self._policy_registry = policy_registry or get_model_policy_registry()
        self._model = model or role_config.model

        # Initialize official AsyncOpenAI SDK client
        # max_retries=0 ensures that Tenacity exclusively controls the retry strategy
        self._client = AsyncOpenAI(
            base_url=self._base_url,
            api_key=self._api_key,
            timeout=self._timeout,
            max_retries=0,
        )

    @property
    def role(self) -> LLMRole:
        """Configured agent role."""
        return self._role

    @property
    def model(self) -> str:
        """Target model identifier for inference."""
        return self._model

    @property
    def base_url(self) -> str:
        """OpenAI-compatible API base URL."""
        return self._base_url

    @property
    def timeout(self) -> float:
        """Configured timeout in seconds."""
        return self._timeout

    @property
    def max_retries(self) -> int:
        """Maximum retry attempts."""
        return self._max_retries

    @property
    def api_key(self) -> str:
        """Masked API key (NFR-SEC-06)."""
        return "***"

    def _resolve_model_for_role(self, role: LLMRole | None) -> str:
        """Resolve model name dynamically from role configuration."""
        return resolve_role_config(role, settings=self._settings).model

    def for_role(self, role: LLMRole | str) -> "UnifiedLLMClient":
        """Return a client instance configured for another role, sharing settings."""
        role_enum = LLMRole(role) if isinstance(role, str) else role
        return UnifiedLLMClient(
            role=role_enum,
            settings=self._settings,
            base_url=self._explicit_base_url,
            api_key=self._explicit_api_key,
            timeout=self._explicit_timeout,
            max_retries=self._explicit_max_retries,
            retry_wait=self._retry_wait,
            policy_registry=self._policy_registry,
        )

    def __repr__(self) -> str:
        """Safe representation masking the API key (NFR-SEC-06)."""
        return (
            f"UnifiedLLMClient(role={self._role.value!r}, "
            f"model={self._model!r}, "
            f"base_url={self._base_url!r}, "
            f"api_key='***')"
        )

    def __str__(self) -> str:
        """Safe string representation."""
        return f"UnifiedLLMClient(role={self._role.value}, model={self._model})"

    async def __aenter__(self) -> "UnifiedLLMClient":
        """Async context manager entry."""
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc_val: BaseException | None,
        exc_tb: Any | None,
    ) -> None:
        """Async context manager exit closing connection pools."""
        await self.close()

    async def _call_chat_completions(
        self,
        messages: list[dict[str, Any]],
        model: str,
        temperature: float,
        max_tokens: int | None,
        response_format: dict[str, Any] | None,
    ) -> Any:
        """Internal invocation wrapped with Tenacity retry policy.

        stop_after_attempt(1 + max_retries) allows the initial attempt plus up to max_retries
        retries (e.g. 1 initial + 3 retries = 4 attempts total), reaching the 4s backoff.
        """
        wait_strategy = self._retry_wait or wait_exponential(multiplier=1, min=1, max=4)
        retrying = AsyncRetrying(
            reraise=True,
            stop=stop_after_attempt(1 + self._max_retries),
            wait=wait_strategy,
            retry=retry_if_exception_type(TRANSIENT_ERRORS),
            before_sleep=_log_retry_attempt,
        )

        async for attempt in retrying:
            with attempt:
                kwargs: dict[str, Any] = {
                    "model": model,
                    "messages": messages,
                    "temperature": temperature,
                }
                if max_tokens is not None:
                    kwargs["max_tokens"] = max_tokens
                if response_format is not None:
                    kwargs["response_format"] = response_format

                adapted_kwargs = self._policy_registry.adapt(model, kwargs)
                try:
                    return await self._client.chat.completions.create(**adapted_kwargs)
                except openai.BadRequestError as bad_req:
                    err_text = str(bad_req).lower()
                    if "response_format" in adapted_kwargs and (
                        "response_format" in err_text or "json_object" in err_text
                    ):
                        logger.warning(
                            "Provider rejected response_format for model '%s'; "
                            "retrying once without response_format.",
                            model,
                        )
                        fallback_kwargs = dict(adapted_kwargs)
                        fallback_kwargs.pop("response_format", None)
                        return await self._client.chat.completions.create(**fallback_kwargs)
                    raise

    async def complete(
        self,
        messages: list[LLMMessage | dict[str, Any]] | None,
        temperature: float = 0.0,
        max_tokens: int | None = None,
        response_format: dict[str, Any] | None = None,
        model: str | None = None,
    ) -> LLMResponse:
        """Execute chat completion with retry resilience and error handling.

        Raises:
            LLMServiceUnavailableException: On persistent failure or exhausted retries.
        """
        target_model = model or self._model

        # Normalize messages to dictionaries
        raw_messages: list[dict[str, Any]] = []
        if messages:
            for msg in messages:
                if msg is None:
                    continue
                if isinstance(msg, LLMMessage):
                    raw_messages.append({"role": msg.role, "content": msg.content})
                elif isinstance(msg, dict):
                    role_val = str(msg.get("role", "user"))
                    content_val = str(msg.get("content", ""))
                    raw_messages.append({"role": role_val, "content": content_val})
                else:
                    raw_messages.append({"role": "user", "content": str(msg)})

        prompt_chars = sum(len(m.get("content", "")) for m in raw_messages)
        logger.info(
            "Calling LLM completion (role=%s, model=%s, base_url=%s, messages=%d, prompt_chars=%d)",
            self._role.value,
            target_model,
            self._base_url,
            len(raw_messages),
            prompt_chars,
            extra={
                "context": {
                    "role": self._role.value,
                    "model": target_model,
                    "base_url": self._base_url,
                    "message_count": len(raw_messages),
                    "prompt_chars": prompt_chars,
                    "max_tokens": max_tokens,
                }
            },
        )
        started_at = time.perf_counter()

        try:
            raw_response = await self._call_chat_completions(
                messages=raw_messages,
                model=target_model,
                temperature=temperature,
                max_tokens=max_tokens,
                response_format=response_format,
            )
        except TRANSIENT_ERRORS as exc:
            logger.error("LLM provider exhausted retries or failed: %s", type(exc).__name__)
            raise LLMServiceUnavailableException(
                message="Service d'inférence LLM temporairement indisponible.",
            ) from None
        except openai.APIError as exc:
            # Map API errors (e.g. auth, balance, bad gateway) to 503 without leaking secrets
            status_code = getattr(exc, "status_code", None)
            logger.error(
                "LLM API error encountered: %s (status_code=%s, model=%s)",
                type(exc).__name__,
                status_code,
                target_model,
            )
            if status_code == 402:
                msg = (
                    f"Crédit ou quota LLM insuffisant (HTTP 402) pour le modèle '{target_model}'."
                )
            elif status_code in (401, 403):
                msg = (
                    f"Authentification ou autorisation LLM refusée (HTTP {status_code}) "
                    f"pour le modèle '{target_model}'."
                )
            elif status_code == 404:
                msg = f"Modèle ou endpoint LLM introuvable (HTTP 404) : '{target_model}'."
            else:
                msg = "Service d'inférence LLM indisponible."
            raise LLMServiceUnavailableException(message=msg) from None
        except Exception as exc:
            logger.error("Unexpected error in LLM client: %s", type(exc).__name__)
            raise LLMServiceUnavailableException(
                message="Erreur inattendue lors de la communication avec le service LLM.",
            ) from None

        duration_ms = round((time.perf_counter() - started_at) * 1000)
        choice = raw_response.choices[0] if raw_response.choices else None
        raw_content = choice.message.content if choice and choice.message else ""
        content = _extract_message_content(choice.message if choice else None)
        finish_reason_raw = choice.finish_reason if choice else None
        finish_reason = finish_reason_raw if isinstance(finish_reason_raw, str) else None
        refusal_raw = (
            getattr(choice.message, "refusal", None) if choice and choice.message else None
        )
        has_refusal = isinstance(refusal_raw, str) and bool(refusal_raw.strip())
        reasoning_raw = (
            getattr(choice.message, "reasoning_content", None)
            if choice and choice.message
            else None
        )
        has_reasoning = isinstance(reasoning_raw, str) and bool(reasoning_raw.strip())
        has_tool_calls = (
            bool(getattr(choice.message, "tool_calls", None))
            if choice and choice.message
            else False
        )

        usage = getattr(raw_response, "usage", None)
        prompt_tokens = usage.prompt_tokens if usage else None
        completion_tokens = usage.completion_tokens if usage else None
        total_tokens = usage.total_tokens if usage else None

        resolved_model = getattr(raw_response, "model", target_model)
        content_chars = len(content.strip())
        if choice is None or content_chars == 0:
            logger.warning(
                "LLM completion returned empty content "
                "(role=%s, model=%s, finish_reason=%s, completion_tokens=%s, "
                "has_refusal=%s, has_reasoning=%s, has_tool_calls=%s, raw_content_type=%s)",
                self._role.value,
                resolved_model,
                finish_reason,
                completion_tokens,
                has_refusal,
                has_reasoning,
                has_tool_calls,
                type(raw_content).__name__,
                extra={
                    "context": {
                        "role": self._role.value,
                        "model": resolved_model,
                        "duration_ms": duration_ms,
                        "finish_reason": finish_reason,
                        "completion_tokens": completion_tokens,
                        "has_refusal": has_refusal,
                        "has_reasoning": has_reasoning,
                        "has_tool_calls": has_tool_calls,
                        "raw_content_type": type(raw_content).__name__,
                    }
                },
            )
        else:
            logger.info(
                "LLM completion succeeded (role=%s, model=%s, duration_ms=%d, "
                "total_tokens=%s, finish_reason=%s, content_chars=%d)",
                self._role.value,
                resolved_model,
                duration_ms,
                total_tokens,
                finish_reason,
                content_chars,
                extra={
                    "context": {
                        "role": self._role.value,
                        "model": resolved_model,
                        "duration_ms": duration_ms,
                        "prompt_tokens": prompt_tokens,
                        "completion_tokens": completion_tokens,
                        "total_tokens": total_tokens,
                        "finish_reason": finish_reason,
                        "content_chars": content_chars,
                    }
                },
            )

        return LLMResponse(
            content=content,
            role=choice.message.role if choice and choice.message else "assistant",
            model=resolved_model,
            finish_reason=finish_reason,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
        )

    async def complete_request(self, request: LLMRequest) -> LLMResponse:
        """Execute completion from an LLMRequest schema instance."""
        target_model = self._resolve_model_for_role(request.role)
        return await self.complete(
            messages=request.messages,
            temperature=request.temperature,
            max_tokens=request.max_tokens,
            response_format=request.response_format,
            model=target_model,
        )

    # Aliases for convenience
    generate = complete
    chat = complete

    async def close(self) -> None:
        """Close underlying HTTP client connection pools."""
        await self._client.close()


def get_llm_client(role: LLMRole | str = LLMRole.PLANNER) -> LLMClientPort:
    """Dependency factory returning an LLMClientPort configured for the given role."""
    from iryx.ai.registry import get_llm_client as resolve_llm_client

    return resolve_llm_client(role=role)
