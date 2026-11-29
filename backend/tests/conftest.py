"""Pytest configuration and shared fixtures for IRYX."""

import os
import sys
from collections.abc import AsyncGenerator, Callable, Generator
from typing import TYPE_CHECKING

import pytest
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

if TYPE_CHECKING:
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from httpx import AsyncClient
    from sqlalchemy.orm import Session

# Ensure required environment variables are set for all test runs
os.environ["SECRET_KEY"] = "test-secret-key-for-unit-testing-32-chars-min"
os.environ["ENVIRONMENT"] = "test"
os.environ["LOG_LEVEL"] = "DEBUG"
os.environ["JWT_ACCESS_TOKEN_EXPIRE_MINUTES"] = "15"

import iryx.core.security  # noqa: E402
from iryx.core.config import get_settings  # noqa: E402

# Ultra-fast Argon2 hasher for test suite (1024 KiB memory, 1 iteration, 1 thread)
# Drops password hashing duration from ~190ms down to ~1ms per hash
_fast_hasher = PasswordHash((Argon2Hasher(time_cost=1, memory_cost=1024, parallelism=1),))
if hasattr(iryx.core.security, "_check_needs_rehash"):
    _fast_hasher.needs_rehash = iryx.core.security._check_needs_rehash
iryx.core.security.password_hash = _fast_hasher


def _import_all_models() -> None:
    """Import all ORM model modules so SQLAlchemy MetaData registers every table."""
    import iryx.analytics.models  # noqa: F401
    import iryx.audit.models  # noqa: F401
    import iryx.auth.models  # noqa: F401
    import iryx.cases.models  # noqa: F401
    import iryx.evidence.models  # noqa: F401
    import iryx.gateway.models  # noqa: F401
    import iryx.orchestrator.models  # noqa: F401
    import iryx.reporting.models  # noqa: F401


def _build_sqlite_memory_engine(*, foreign_keys: bool = False):
    """Create a StaticPool in-memory SQLite engine with all IRYX tables created once."""
    from sqlalchemy import create_engine, event
    from sqlalchemy.pool import StaticPool

    from iryx.db.base import Base

    _import_all_models()
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    if foreign_keys:

        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, connection_record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    Base.metadata.create_all(bind=engine)
    return engine


def _truncate_all_tables(engine) -> None:
    """Fast per-test cleanup preserving tables while respecting audit_events triggers."""
    from sqlalchemy import text

    from iryx.audit.triggers import install_audit_triggers
    from iryx.db.base import Base

    with engine.begin() as conn:
        conn.execute(text("DROP TRIGGER IF EXISTS trg_audit_events_no_update"))
        conn.execute(text("DROP TRIGGER IF EXISTS trg_audit_events_no_delete"))
        for table in reversed(Base.metadata.sorted_tables):
            conn.execute(table.delete())
        install_audit_triggers(conn)


@pytest.fixture(scope="session")
def _shared_engine():
    """Session-scoped in-memory SQLite engine with all IRYX tables created once."""
    from iryx.db.base import Base

    engine = _build_sqlite_memory_engine(foreign_keys=False)
    yield engine
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture(scope="session")
def _shared_fk_engine():
    """Session-scoped in-memory SQLite engine with PRAGMA foreign_keys=ON."""
    from iryx.db.base import Base

    engine = _build_sqlite_memory_engine(foreign_keys=True)
    yield engine
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture(scope="session")
def fastapi_app() -> "FastAPI":
    """Lazily import and expose the global FastAPI application only when needed."""
    from iryx.main import app

    return app


@pytest.fixture
def db_session(_shared_engine) -> Generator["Session", None, None]:
    """Provide an isolated database session with get_db override and fast table cleanup."""
    from sqlalchemy.orm import sessionmaker

    from iryx.api.dependencies import get_db

    TestingSessionLocal = sessionmaker(bind=_shared_engine, autoflush=False, autocommit=False)
    session = TestingSessionLocal()

    def override_get_db() -> Generator["Session", None, None]:
        yield session

    main_mod = sys.modules.get("iryx.main")
    if main_mod is not None and hasattr(main_mod, "app"):
        main_mod.app.dependency_overrides[get_db] = override_get_db
    else:
        from iryx.main import app

        app.dependency_overrides[get_db] = override_get_db

    try:
        yield session
    finally:
        session.close()
        _truncate_all_tables(_shared_engine)


@pytest.fixture
def fk_db_session(_shared_fk_engine) -> Generator["Session", None, None]:
    """Provide an isolated SQLite session with PRAGMA foreign_keys=ON and fast cleanup."""
    from sqlalchemy.orm import sessionmaker

    TestingSessionLocal = sessionmaker(bind=_shared_fk_engine, autoflush=False, autocommit=False)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        _truncate_all_tables(_shared_fk_engine)


@pytest.fixture(autouse=True)
def reset_settings_cache():
    """Clear settings cache and rate limits before each test to guarantee isolation."""
    get_settings.cache_clear()
    rate_limit_mod = sys.modules.get("iryx.core.rate_limit")
    if rate_limit_mod is not None:
        rate_limit_mod.reset_in_memory_rate_limits()
    yield
    if rate_limit_mod is None:
        rate_limit_mod = sys.modules.get("iryx.core.rate_limit")
    if rate_limit_mod is not None:
        rate_limit_mod.reset_in_memory_rate_limits()
    get_settings.cache_clear()


@pytest.fixture(autouse=True)
def cleanup_dependency_overrides():
    """Ensure FastAPI overrides and orchestrator runtime context are cleared per test."""
    graph_mod = sys.modules.get("iryx.orchestrator.graph")
    if graph_mod is not None and hasattr(graph_mod, "set_runtime_context"):
        graph_mod.set_runtime_context({})
    yield
    main_mod = sys.modules.get("iryx.main")
    if main_mod is not None and hasattr(main_mod, "app"):
        main_mod.app.dependency_overrides.clear()
    graph_mod = sys.modules.get("iryx.orchestrator.graph")
    if graph_mod is not None and hasattr(graph_mod, "set_runtime_context"):
        graph_mod.set_runtime_context({})
    cp_mod = sys.modules.get("iryx.orchestrator.checkpointer")
    if cp_mod is not None and hasattr(cp_mod, "reset_memory_saver"):
        cp_mod.reset_memory_saver()


@pytest.fixture
def auth_headers() -> Callable[[object], dict[str, str]]:
    """Factory fixture generating Authorization header with Bearer JWT for specified user."""

    def _make(user: object) -> dict[str, str]:
        user_id = getattr(user, "id", None)
        email = getattr(user, "email", None)
        token = iryx.core.security.create_access_token(data={"sub": str(user_id), "email": email})
        return {"Authorization": f"Bearer {token}"}

    return _make


@pytest.fixture
async def async_client(fastapi_app: "FastAPI") -> AsyncGenerator["AsyncClient", None]:
    """Async HTTP client fixture with disabled exception re-raising for status verification."""
    from httpx import ASGITransport, AsyncClient

    transport = ASGITransport(app=fastapi_app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client


@pytest.fixture
def client(fastapi_app: "FastAPI") -> "TestClient":
    """Synchronous Starlette TestClient fixture with disabled server exception re-raising."""
    from fastapi.testclient import TestClient

    return TestClient(fastapi_app, raise_server_exceptions=False)
