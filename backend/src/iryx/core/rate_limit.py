"""Redis-backed rate limiter with in-memory fallback for authentication endpoints."""

from __future__ import annotations

import logging
import threading
import time
from collections import deque

import redis

from iryx.core.config import get_settings
from iryx.core.exceptions import RateLimitExceededException

logger = logging.getLogger("iryx.rate_limit")

_MEMORY_LOCK = threading.Lock()
_MEMORY_BUCKETS: dict[str, deque[float]] = {}
_REDIS_CLIENT: redis.Redis | None = None
_REDIS_URL_BOUND: str | None = None


def _get_redis_client() -> redis.Redis | None:
    """Return a lazily initialized Redis client or None if unavailable."""
    global _REDIS_CLIENT, _REDIS_URL_BOUND
    settings = get_settings()
    if settings.environment.strip().lower() == "test":
        return None
    if _REDIS_CLIENT is not None and settings.redis_url == _REDIS_URL_BOUND:
        return _REDIS_CLIENT
    try:
        client = redis.Redis.from_url(
            settings.redis_url,
            socket_connect_timeout=0.5,
            socket_timeout=0.5,
            decode_responses=True,
        )
        _REDIS_CLIENT = client
        _REDIS_URL_BOUND = settings.redis_url
        return client
    except Exception:
        return None


def reset_in_memory_rate_limits() -> None:
    """Clear the local in-memory rate-limit counters (intended for unit/integration tests)."""
    with _MEMORY_LOCK:
        _MEMORY_BUCKETS.clear()


def _check_memory_limit(key: str, limit: int, window_seconds: int) -> None:
    now = time.monotonic()
    cutoff = now - window_seconds
    with _MEMORY_LOCK:
        bucket = _MEMORY_BUCKETS.setdefault(key, deque())
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= limit:
            raise RateLimitExceededException()
        bucket.append(now)


def enforce_rate_limit(scope: str, identifier: str, limit: int, window_seconds: int) -> None:
    """Enforce a fixed/sliding window rate limit using Redis with an in-memory fallback.

    Raises RateLimitExceededException (HTTP 429) if the caller exceeds ``limit`` requests
    within ``window_seconds``.
    """
    settings = get_settings()
    if not settings.auth_rate_limit_enabled:
        return

    safe_id = (identifier or "unknown").strip().lower()[:160]
    redis_key = f"iryx:rl:{scope}:{safe_id}"

    client = _get_redis_client()
    if client is not None:
        try:
            pipe = client.pipeline()
            pipe.incr(redis_key)
            pipe.ttl(redis_key)
            count, ttl = pipe.execute()
            if int(count) == 1 or int(ttl) < 0:
                client.expire(redis_key, window_seconds)
            if int(count) > limit:
                raise RateLimitExceededException()
            return
        except RateLimitExceededException:
            raise
        except Exception as exc:
            logger.warning(
                "Redis rate limiter unavailable, falling back to process memory: %s",
                str(exc),
            )

    _check_memory_limit(redis_key, limit=limit, window_seconds=window_seconds)
