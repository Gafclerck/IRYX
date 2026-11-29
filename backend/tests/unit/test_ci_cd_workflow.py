"""Validation statique du workflow GitHub Actions CI/CD."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

PROJECT_ROOT = Path(__file__).resolve().parents[3]
WORKFLOW_FILE = PROJECT_ROOT / ".github" / "workflows" / "ci-cd.yml"
DOCKERIGNORE_FILE = PROJECT_ROOT / ".dockerignore"
EXPECTED_SYMBOLS_SHA256 = "231d69735b9a5482b16bdbf1ec356e0a95574c44079e68dfb02ebddb34d55f3e"


def load_workflow() -> dict[str, Any]:
    """Load the GitHub Actions CI/CD YAML file."""
    with WORKFLOW_FILE.open(encoding="utf-8") as stream:
        data = yaml.safe_load(stream)
    assert isinstance(data, dict)
    return data


def test_workflow_triggers_on_main_push_and_pr() -> None:
    """Pipeline must run on push and pull_request targeting main."""
    workflow = load_workflow()
    # PyYAML parses unquoted 'on:' key as boolean True
    triggers = workflow.get("on") or workflow.get(True)
    assert isinstance(triggers, dict)
    assert "main" in triggers["push"]["branches"]
    assert "main" in triggers["pull_request"]["branches"]
    assert "workflow_dispatch" in triggers


def test_workflow_defines_ci_and_docker_cd_jobs() -> None:
    """Ensure backend, frontend, compose validation, and both Docker builds exist."""
    jobs = load_workflow()["jobs"]
    expected_jobs = {
        "backend-ci",
        "frontend-ci",
        "compose-validate",
        "docker-build-api",
        "docker-build-worker",
    }
    assert expected_jobs.issubset(set(jobs))

    for build_job in ("docker-build-api", "docker-build-worker"):
        needs = set(jobs[build_job]["needs"])
        assert {"backend-ci", "compose-validate"}.issubset(needs)
        perms = jobs[build_job]["permissions"]
        assert perms["packages"] == "write"


def test_docker_jobs_push_to_ghcr_only_on_main_and_verify_symbols() -> None:
    """Docker pushes target GHCR on main push, and worker checks Volatility SHA-256."""
    text = WORKFLOW_FILE.read_text(encoding="utf-8")
    assert "REGISTRY: ghcr.io" in text
    assert "github.event_name == 'push' && github.ref == 'refs/heads/main'" in text
    assert EXPECTED_SYMBOLS_SHA256 in text
    assert "VOLATILITY_SYMBOLS_URL" in text
    assert "backend/docker/Dockerfile.api" in text
    assert "backend/docker/Dockerfile.worker" in text


def test_dockerignore_excludes_github_workflows() -> None:
    """Editing workflows must not bust Docker build layer cache."""
    text = DOCKERIGNORE_FILE.read_text(encoding="utf-8")
    assert "/.github/" in text


def test_worker_symbols_skip_outside_main_and_use_cache() -> None:
    """Worker symbols are cached and non-main runs skip gracefully without secret."""
    workflow = load_workflow()
    worker_steps = workflow["jobs"]["docker-build-worker"]["steps"]

    cache_steps = [s for s in worker_steps if str(s.get("uses", "")).startswith("actions/cache@")]
    assert len(cache_steps) == 1
    assert cache_steps[0]["with"]["path"] == "backend/docker/symbols/windows.zip"
    assert "VOLATILITY_SYMBOLS_SHA256" in cache_steps[0]["with"]["key"]

    symbols_step = next(s for s in worker_steps if s.get("id") == "symbols")
    run_script = symbols_step["run"]
    assert symbols_step["env"]["EVENT_NAME"] == "${{ github.event_name }}"
    assert symbols_step["env"]["REF_FULL"] == "${{ github.ref }}"
    assert (
        'elif [ "$EVENT_NAME" != "push" ] || [ "$REF_FULL" != "refs/heads/main" ]; then'
        in run_script
    )
    assert 'echo "skip=true" >> "$GITHUB_OUTPUT"' in run_script
    assert "exit 1" in run_script
