"""LangGraph Checkpointer factory and utilities for PostgreSQL and in-memory test environments."""

import contextlib
import logging
import threading
from typing import Any

from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.checkpoint.memory import MemorySaver

from iryx.core.config import get_settings

logger = logging.getLogger("iryx.orchestrator.checkpointer")

_memory_saver_instance: MemorySaver | None = None
_postgres_saver_instance: BaseCheckpointSaver | None = None
_postgres_pool_instance: Any | None = None
_postgres_saver_lock = threading.Lock()


def get_memory_saver() -> MemorySaver:
    """Return a process-wide MemorySaver instance for test or in-memory execution."""
    global _memory_saver_instance
    if _memory_saver_instance is None:
        _memory_saver_instance = MemorySaver()
    return _memory_saver_instance


def reset_memory_saver() -> None:
    """Reset the process-wide MemorySaver instance (useful between test runs)."""
    global _memory_saver_instance
    _memory_saver_instance = MemorySaver()


def normalize_postgres_url(url: str) -> str:
    """Convert SQLAlchemy postgres connection URLs to standard psycopg/libpq connection URLs."""
    if url.startswith("postgresql+psycopg://"):
        return url.replace("postgresql+psycopg://", "postgresql://", 1)
    if url.startswith("postgresql+psycopg2://"):
        return url.replace("postgresql+psycopg2://", "postgresql://", 1)
    return url


def _schema_needs_setup(pool: Any, saver: Any) -> bool:
    """Check in read-only mode whether LangGraph checkpoint migrations remain pending.

    Avoids running ``PostgresSaver.setup()`` (which executes ``CREATE INDEX CONCURRENTLY``)
    during live HTTP requests once migrations are already applied.
    """
    migrations = getattr(saver, "MIGRATIONS", ())
    expected_version = len(migrations) - 1
    if expected_version < 0:
        return False

    try:
        with pool.connection() as conn, conn.cursor() as cur:
            cur.execute("SELECT to_regclass('checkpoint_migrations') AS reg")
            reg_row = cur.fetchone()
            reg_val = (
                reg_row["reg"]
                if isinstance(reg_row, dict)
                else (reg_row[0] if reg_row else None)
            )
            if reg_val is None:
                return True
            cur.execute("SELECT v FROM checkpoint_migrations ORDER BY v DESC LIMIT 1")
            ver_row = cur.fetchone()
            if ver_row is None:
                return True
            current_version = ver_row["v"] if isinstance(ver_row, dict) else ver_row[0]
            return int(current_version) < expected_version
    except Exception:
        return True


def _create_postgres_saver(clean_url: str, *, allow_setup: bool) -> tuple[BaseCheckpointSaver, Any]:
    """Instantiate a PostgreSQL checkpointer pool and optionally run one-time schema setup."""
    from langgraph.checkpoint.postgres import PostgresSaver
    from psycopg.rows import dict_row
    from psycopg_pool import ConnectionPool

    pool = ConnectionPool(
        clean_url,
        min_size=1,
        max_size=5,
        kwargs={"autocommit": True, "prepare_threshold": 0, "row_factory": dict_row},
        open=True,
    )
    try:
        saver = PostgresSaver(pool)
        if allow_setup and _schema_needs_setup(pool, saver):
            try:
                saver.setup()
            except Exception as setup_exc:
                logger.debug("Checkpointer setup note: %s", setup_exc)
        return saver, pool
    except Exception:
        with contextlib.suppress(Exception):
            pool.close()
        raise


def get_checkpointer(
    database_url: str | None = None,
    force_memory: bool = False,
    *,
    allow_setup: bool = False,
) -> BaseCheckpointSaver:
    """Factory returning appropriate LangGraph checkpointer based on configuration and environment.

    In production/PostgreSQL environments, returns a process-wide thread-safe PostgresSaver
    without executing ``CREATE INDEX CONCURRENTLY`` inside HTTP request transactions unless
    ``allow_setup=True`` (used during startup initialization).
    In testing, SQLite or memory-forced modes, returns a MemorySaver instance.
    """
    settings = get_settings()
    url = database_url or settings.database_url

    if force_memory or settings.environment == "test" or url.startswith("sqlite"):
        return get_memory_saver()

    if url.startswith("postgresql"):
        global _postgres_saver_instance, _postgres_pool_instance
        if _postgres_saver_instance is None:
            with _postgres_saver_lock:
                if _postgres_saver_instance is None:
                    try:
                        clean_url = normalize_postgres_url(url)
                        saver, pool = _create_postgres_saver(
                            clean_url,
                            allow_setup=allow_setup,
                        )
                        _postgres_saver_instance = saver
                        _postgres_pool_instance = pool
                    except Exception as exc:
                        logger.warning(
                            "Could not initialize PostgresSaver (%s). Falling back to MemorySaver.",
                            exc,
                        )
                        return get_memory_saver()
        return _postgres_saver_instance

    return get_memory_saver()


def initialize_checkpointer(database_url: str | None = None) -> BaseCheckpointSaver:
    """Initialize the checkpointer and apply pending LangGraph migrations at startup.

    Must run outside HTTP request transactions (e.g. FastAPI lifespan) so
    ``CREATE INDEX CONCURRENTLY`` cannot deadlock against an open ``get_db`` session.
    """
    return get_checkpointer(database_url=database_url, allow_setup=True)


def close_checkpointer() -> None:
    """Close the global PostgreSQL checkpointer connection pool on shutdown."""
    global _postgres_saver_instance, _postgres_pool_instance
    with _postgres_saver_lock:
        pool = _postgres_pool_instance
        _postgres_saver_instance = None
        _postgres_pool_instance = None
    if pool is not None:
        with contextlib.suppress(Exception):
            pool.close()


def get_checkpointer_dependency() -> BaseCheckpointSaver:
    """FastAPI dependency yielding the configured checkpointer."""
    return get_checkpointer()
