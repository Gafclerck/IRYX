"""Tests for DB pool hardening, readiness probe, and checkpointer deadlock prevention."""

from __future__ import annotations

import concurrent.futures
import io
import sys
import types
import uuid
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi import UploadFile
from sqlalchemy.exc import TimeoutError as SQLAlchemyTimeoutError

from iryx.core.config import Settings
from iryx.core.exceptions import DatabaseUnavailableException
from iryx.db.session import _build_engine_kwargs, get_db_session
from iryx.orchestrator import checkpointer as cp_mod
from iryx.orchestrator.services import InvestigationService


def test_build_engine_kwargs_postgresql_vs_sqlite() -> None:
    """Pool sizing options apply to PostgreSQL URLs and are omitted for SQLite."""
    pg_settings = Settings(
        secret_key="x" * 32,
        database_url="postgresql+psycopg://u:p@localhost:5432/db",
        db_pool_size=12,
        db_max_overflow=24,
        db_pool_timeout=45,
        db_pool_recycle=900,
    )
    pg_kwargs = _build_engine_kwargs(pg_settings)
    assert pg_kwargs == {
        "pool_pre_ping": True,
        "pool_size": 12,
        "max_overflow": 24,
        "pool_timeout": 45,
        "pool_recycle": 900,
    }

    sqlite_settings = Settings(
        secret_key="x" * 32,
        database_url="sqlite:///:memory:",
    )
    assert _build_engine_kwargs(sqlite_settings) == {"pool_pre_ping": True}


def test_get_db_session_converts_pool_timeout_to_503() -> None:
    """QueuePool TimeoutError must translate to DatabaseUnavailableException (HTTP 503)."""
    with patch(
        "iryx.db.session.SessionLocal",
        side_effect=SQLAlchemyTimeoutError("QueuePool limit of size 5 overflow 10 reached"),
    ):
        gen = get_db_session()
        with pytest.raises(DatabaseUnavailableException) as exc_info:
            next(gen)
        assert exc_info.value.status_code == 503


def test_get_checkpointer_is_thread_safe_and_skips_setup_by_default() -> None:
    """Concurrent get_checkpointer() calls create a single pool without running setup()."""
    created_pools: list[MagicMock] = []
    setup_calls: list[bool] = []

    class FakeConnectionPool:
        def __init__(self, *args, **kwargs) -> None:
            self.closed = False
            self.kwargs = kwargs
            created_pools.append(self)

        def close(self) -> None:
            self.closed = True

    class FakePostgresSaver:
        MIGRATIONS = ["m0", "m1"]

        def __init__(self, pool) -> None:
            self.pool = pool

        def setup(self) -> None:
            setup_calls.append(True)

    fake_pg_mod = types.ModuleType("langgraph.checkpoint.postgres")
    fake_pg_mod.PostgresSaver = FakePostgresSaver  # type: ignore[attr-defined]
    fake_psycopg_rows = types.ModuleType("psycopg.rows")
    fake_psycopg_rows.dict_row = object()  # type: ignore[attr-defined]
    fake_pool_mod = types.ModuleType("psycopg_pool")
    fake_pool_mod.ConnectionPool = FakeConnectionPool  # type: ignore[attr-defined]

    cp_mod.close_checkpointer()
    prod_settings = Settings(
        secret_key="x" * 32,
        jwt_secret_key="y" * 32,
        environment="production",
        database_url="postgresql+psycopg://iryx:secret@localhost:5432/iryx_db",
    )

    try:
        with (
            patch.object(cp_mod, "get_settings", return_value=prod_settings),
            patch.dict(
                sys.modules,
                {
                    "langgraph.checkpoint.postgres": fake_pg_mod,
                    "psycopg.rows": fake_psycopg_rows,
                    "psycopg_pool": fake_pool_mod,
                },
            ),
        ):
            with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
                results = list(executor.map(lambda _: cp_mod.get_checkpointer(), range(6)))

            assert len(created_pools) == 1
            assert created_pools[0].kwargs["min_size"] == 1
            assert created_pools[0].kwargs["max_size"] == 5
            assert setup_calls == []
            assert all(item is results[0] for item in results)
    finally:
        cp_mod.close_checkpointer()

    assert created_pools[0].closed is True


def test_initialize_checkpointer_runs_setup_once_when_needed() -> None:
    """initialize_checkpointer() runs setup() only when checkpoint_migrations is missing."""
    setup_calls: list[bool] = []

    class FakeConnectionPool:
        def __init__(self, *args, **kwargs) -> None:
            self.closed = False

        def close(self) -> None:
            self.closed = True

    class FakePostgresSaver:
        MIGRATIONS = ["m0", "m1"]

        def __init__(self, pool) -> None:
            self.pool = pool

        def setup(self) -> None:
            setup_calls.append(True)

    fake_pg_mod = types.ModuleType("langgraph.checkpoint.postgres")
    fake_pg_mod.PostgresSaver = FakePostgresSaver  # type: ignore[attr-defined]
    fake_psycopg_rows = types.ModuleType("psycopg.rows")
    fake_psycopg_rows.dict_row = object()  # type: ignore[attr-defined]
    fake_pool_mod = types.ModuleType("psycopg_pool")
    fake_pool_mod.ConnectionPool = FakeConnectionPool  # type: ignore[attr-defined]

    cp_mod.close_checkpointer()
    prod_settings = Settings(
        secret_key="x" * 32,
        jwt_secret_key="y" * 32,
        environment="production",
        database_url="postgresql+psycopg://iryx:secret@localhost:5432/iryx_db",
    )

    try:
        with (
            patch.object(cp_mod, "get_settings", return_value=prod_settings),
            patch.object(cp_mod, "_schema_needs_setup", return_value=True),
            patch.dict(
                sys.modules,
                {
                    "langgraph.checkpoint.postgres": fake_pg_mod,
                    "psycopg.rows": fake_psycopg_rows,
                    "psycopg_pool": fake_pool_mod,
                },
            ),
        ):
            cp_mod.initialize_checkpointer()
            assert setup_calls == [True]
    finally:
        cp_mod.close_checkpointer()


def test_investigation_service_list_does_not_initialize_checkpointer(db_session) -> None:
    """Listing investigations must not touch the LangGraph checkpointer factory."""
    with patch("iryx.orchestrator.services.get_checkpointer") as mock_cp:
        svc = InvestigationService(db_session)
        assert svc.list_investigation_runs(uuid.uuid4()) == []
        mock_cp.assert_not_called()


def test_health_ready_returns_200_when_db_ok_and_503_when_db_down(client, _shared_engine) -> None:
    """GET /health/ready reports 200 on live DB and 503 if DB connection fails."""
    with (
        patch("iryx.db.session.engine", _shared_engine),
        patch("iryx.core.rate_limit._get_redis_client", return_value=None),
    ):
        ok_resp = client.get("/health/ready")
        assert ok_resp.status_code == 200
        assert ok_resp.json()["database"] == "ok"

    failing_engine = MagicMock()
    failing_engine.connect.side_effect = SQLAlchemyTimeoutError("pool exhausted")
    with (
        patch("iryx.db.session.engine", failing_engine),
        patch("iryx.core.rate_limit._get_redis_client", return_value=None),
    ):
        fail_resp = client.get("/health/ready")
        assert fail_resp.status_code == 503
        assert fail_resp.json()["status"] == "unavailable"
        assert fail_resp.json()["database"] == "unavailable"


@pytest.mark.asyncio
async def test_upload_evidence_releases_read_transaction_before_streaming(
    db_session,
    tmp_path: Path,
) -> None:
    """upload_evidence must roll back prior dependency read transaction before disk streaming."""
    from iryx.evidence.services import EvidenceService

    case_id = uuid.uuid4()
    user_id = uuid.uuid4()
    service = EvidenceService(db_session)
    service.settings = Settings(
        secret_key="x" * 32,
        evidence_storage_path=str(tmp_path),
        evidence_staging_path=str(tmp_path / "staging"),
    )

    upload = UploadFile(filename="sample.log", file=io.BytesIO(b"log line\n"))

    with (
        patch.object(db_session, "in_transaction", return_value=True),
        patch.object(db_session, "rollback", wraps=db_session.rollback) as mock_rollback,
        patch("iryx.evidence.services.process_evidence_ingestion.delay"),
        patch("iryx.evidence.services.AuditService.record"),
        patch.object(db_session, "commit"),
        patch.object(db_session, "refresh"),
    ):
        await service.upload_evidence(
            case_id=case_id,
            file=upload,
            current_user_id=user_id,
        )

    assert mock_rollback.call_count >= 1
