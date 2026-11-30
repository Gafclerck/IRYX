"""Unit tests verifying SOLID (DIP, OCP, LSP, ISP, SRP) AI architecture."""

from __future__ import annotations

import json
import uuid
from typing import Any

import pytest
from pydantic import BaseModel

from iryx.ai.policies import ModelPolicyRegistry, ReasoningModelPolicy
from iryx.ai.ports import LLMClientPort
from iryx.ai.registry import LLMProviderRegistry, resolve_role_config
from iryx.ai.schemas import LLMMessage, LLMResponse, LLMRole
from iryx.core.config import Settings
from iryx.gateway.base import BaseTool, ToolExecutionContext, ToolExecutionResult
from iryx.gateway.registry import ToolRegistry
from iryx.orchestrator.analyst import AnalystAgent
from iryx.orchestrator.planner import PlannerAgent
from iryx.reporting.pseudonymizer import DeterministicPseudonymizer
from iryx.reporting.rapporteur_agent import RapporteurAgent
from iryx.reporting.schemas import CANONICAL_SECTION_KEYS


class CustomPortDouble:
    """Pure LLMClientPort implementation unrelated to UnifiedLLMClient (DIP/LSP)."""

    def __init__(self, role: LLMRole, responder: Any, timeout: float = 120.0) -> None:
        self._role = role
        self._responder = responder
        self.timeout = timeout
        self.calls: list[list[dict[str, Any]]] = []

    @property
    def role(self) -> LLMRole:
        return self._role

    def for_role(self, role: LLMRole | str) -> CustomPortDouble:
        role_enum = LLMRole(role) if isinstance(role, str) else role
        return CustomPortDouble(role_enum, self._responder, timeout=self.timeout)

    async def complete(
        self,
        messages: list[LLMMessage | dict[str, Any]] | None,
        temperature: float = 0.0,
        max_tokens: int | None = None,
        response_format: dict[str, Any] | None = None,
        model: str | None = None,
    ) -> LLMResponse:
        del temperature, max_tokens, response_format, model
        normalized = [
            m if isinstance(m, dict) else {"role": m.role, "content": m.content}
            for m in (messages or [])
        ]
        self.calls.append(normalized)
        return LLMResponse(
            content=self._responder(self._role, normalized),
            role="assistant",
            model="custom-port-double",
        )


class _DummyToolParams(BaseModel):
    evidence_id: str


class _CustomRegisteredTool(BaseTool):
    name = "custom_forensic_tool"
    description = "Analyse personnalisée d'artefacts spéciaux (.custom)."
    parameters_schema = _DummyToolParams

    async def execute(
        self, params: BaseModel, context: ToolExecutionContext
    ) -> ToolExecutionResult:
        del params, context
        return ToolExecutionResult()


def test_role_config_supports_per_role_hybrid_overrides() -> None:
    """Verify each role can resolve an independent provider/endpoint/key/timeout from Settings."""
    settings = Settings(
        secret_key="secret",
        llm_provider="openai_compatible",
        openai_api_base="https://api.rodiumai.io/v1",
        openai_api_key="rd_sk_global",
        planner_model="google/gemma-4-31b",
        analyst_model="deepseek/deepseek-v4.1-flash",
        rapporteur_model="anthropic/claude-haiku-5-5",
        planner_provider="ollama",
        planner_api_base="http://localhost:11434/v1",
        planner_api_key="ollama",
        planner_timeout_seconds=120,
    )

    planner_cfg = resolve_role_config(LLMRole.PLANNER, settings=settings)
    assert planner_cfg.provider == "ollama"
    assert planner_cfg.base_url == "http://localhost:11434/v1"
    assert planner_cfg.api_key == "ollama"
    assert planner_cfg.model == "google/gemma-4-31b"
    assert planner_cfg.timeout_seconds == 120.0
    assert "ollama" not in repr(planner_cfg).split("api_key=")[-1]

    analyst_cfg = resolve_role_config(LLMRole.ANALYST, settings=settings)
    assert analyst_cfg.provider == "openai_compatible"
    assert analyst_cfg.base_url == "https://api.rodiumai.io/v1"
    assert analyst_cfg.model == "deepseek/deepseek-v4.1-flash"
    assert analyst_cfg.timeout_seconds == 60.0

    rapporteur_cfg = resolve_role_config(LLMRole.RAPPORTEUR, settings=settings)
    assert rapporteur_cfg.base_url == "https://api.rodiumai.io/v1"
    assert rapporteur_cfg.model == "anthropic/claude-haiku-5-5"


def test_provider_registry_is_extensible_without_modifying_existing_code() -> None:
    """Verify OCP: new provider builders can be registered and resolved by config."""
    registry = LLMProviderRegistry()
    registry.register(
        "custom_sdk",
        lambda cfg, _s: CustomPortDouble(cfg.role, lambda *_args: "{}"),
    )

    settings = Settings(
        secret_key="secret",
        llm_provider="custom_sdk",
        planner_model="custom/model-1",
    )
    client = registry.create(LLMRole.PLANNER, settings=settings)
    assert isinstance(client, LLMClientPort)
    assert isinstance(client, CustomPortDouble)
    assert client.role == LLMRole.PLANNER


def test_provider_registry_rejects_unknown_provider_with_clear_error() -> None:
    """Verify unknown provider names fail loudly with available options."""
    registry = LLMProviderRegistry()
    settings = Settings(secret_key="secret", llm_provider="unknown_vendor")
    with pytest.raises(ValueError, match="Fournisseur LLM non enregistré"):
        registry.create(LLMRole.PLANNER, settings=settings)


def test_model_policy_registry_adapts_reasoning_models_and_allows_extensions() -> None:
    """Verify OCP: reasoning models and custom policies adapt kwargs without altering clients."""
    policies = ModelPolicyRegistry(policies=[ReasoningModelPolicy()])

    standard_kwargs = policies.adapt(
        "anthropic/claude-haiku-5-5",
        {"model": "anthropic/claude-haiku-5-5", "temperature": 0.0, "max_tokens": 500},
    )
    assert standard_kwargs["temperature"] == 0.0
    assert standard_kwargs["max_tokens"] == 500

    reasoning_kwargs = policies.adapt(
        "openai/o4-mini",
        {"model": "openai/o4-mini", "temperature": 0.0, "max_tokens": 500},
    )
    assert "temperature" not in reasoning_kwargs
    assert "max_tokens" not in reasoning_kwargs
    assert reasoning_kwargs["max_completion_tokens"] == 500

    class ForceJsonPolicy:
        def supports(self, model: str) -> bool:
            return model.startswith("strict-json/")

        def adapt_kwargs(self, model: str, kwargs: dict[str, Any]) -> dict[str, Any]:
            del model
            updated = dict(kwargs)
            updated.setdefault("response_format", {"type": "json_object"})
            return updated

    policies.register(ForceJsonPolicy())
    custom_kwargs = policies.adapt(
        "strict-json/v1",
        {"model": "strict-json/v1", "temperature": 0.0},
    )
    assert custom_kwargs["response_format"] == {"type": "json_object"}


@pytest.mark.asyncio
async def test_agents_accept_any_llm_client_port_and_dynamic_tools() -> None:
    """Verify DIP & OCP across Planner, Analyst, and Rapporteur with zero UnifiedLLMClient."""
    evidence_id = str(uuid.uuid4())
    obs_id = str(uuid.uuid4())
    tool_exec_id = str(uuid.uuid4())

    def responder(role: LLMRole, _messages: list[dict[str, Any]]) -> str:
        if role == LLMRole.PLANNER:
            return json.dumps(
                {
                    "summary": "Plan utilisant l'outil enregistré dynamiquement.",
                    "steps": [
                        {
                            "step_id": 1,
                            "tool_name": "custom_forensic_tool",
                            "target_evidence_id": evidence_id,
                            "parameters": {},
                            "rationale": "Artefact compatible .custom",
                        }
                    ],
                }
            )
        if role == LLMRole.ANALYST:
            return json.dumps(
                {
                    "summary": "Constat corrélé",
                    "findings": [
                        {
                            "title": "Activité suspecte confirmée",
                            "severity": "high",
                            "confidence": "high",
                            "finding_type": "fact",
                            "observation_refs": [obs_id],
                            "tool_execution_refs": [tool_exec_id],
                        }
                    ],
                }
            )
        return json.dumps({key: "Contenu de synthèse." for key in CANONICAL_SECTION_KEYS})

    port_client = CustomPortDouble(LLMRole.PLANNER, responder, timeout=95.0)
    assert isinstance(port_client, LLMClientPort)

    tool_reg = ToolRegistry(whitelist=["custom_forensic_tool", "hash_sha256"])
    tool_reg.register(_CustomRegisteredTool())

    planner = PlannerAgent(llm_client=port_client, tool_registry=tool_reg)
    plan_res = await planner.plan(
        evidences=[
            {
                "id": evidence_id,
                "original_name": "trace.custom",
                "file_size": 512,
                "detected_type": "application/octet-stream",
                "sha256": "a" * 64,
            }
        ]
    )
    assert plan_res.plan is not None
    assert plan_res.plan.steps[0].tool_name == "custom_forensic_tool"
    sent_prompt = port_client.calls[0][1]["content"]
    assert "Analyse personnalisée d'artefacts spéciaux (.custom)." in sent_prompt
    assert "hash_sha256" not in sent_prompt

    analyst = AnalystAgent(llm_client=port_client.for_role(LLMRole.ANALYST))
    analyst_res = await analyst.analyze(
        observations=[
            {
                "id": obs_id,
                "tool_name": "custom_forensic_tool",
                "tool_execution_id": tool_exec_id,
                "normalized_content": {"event": "suspicious"},
            }
        ]
    )
    assert analyst_res.status == "completed"
    assert len(analyst_res.findings) == 1

    rapporteur = RapporteurAgent(
        llm_client=port_client.for_role(LLMRole.RAPPORTEUR),
        pseudonymizer=DeterministicPseudonymizer(secret_key="test-secret-key"),
    )
    assert rapporteur._resolve_timeout(port_client) == 95.0
    report = rapporteur.generate_sync(
        {
            "case_id": uuid.uuid4(),
            "case": {"title": "Cas test", "description": "Desc"},
            "facts": [{"title": "Activité suspecte confirmée", "severity": "high"}],
        },
        h3_approved=True,
    )
    assert report.metadata["mode"] == "external"
    assert len(report.sections) == len(CANONICAL_SECTION_KEYS)
