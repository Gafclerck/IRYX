"""IRYX Application Configuration via Pydantic Settings."""

from functools import lru_cache
from typing import Any, Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized, typed, immutable application settings."""

    model_config = SettingsConfigDict(
        env_file=(".env", "backend/.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Core Application Settings
    app_name: str = "IRYX API"
    app_version: str = "0.1.0"
    environment: str = "development"
    debug: bool = False
    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: list[str] = ["http://localhost:3000", "http://localhost:8000"]
    log_level: str = "INFO"

    # Security & Authentication (ADR-0006, ADR-0011, Story 1.4+)
    secret_key: str = Field(..., description="Application secret key (mandatory)")
    jwt_secret_key: str = Field(
        "change-me-in-production-use-a-strong-jwt-secret-key",
        description="Cryptographic secret key for signing JWT tokens",
    )
    jwt_algorithm: str = Field("HS256", description="Cryptographic algorithm for JWT signature")
    jwt_access_token_expire_minutes: int = Field(
        15, gt=0, description="Access token expiration in minutes (15 min = 900s)"
    )
    jwt_refresh_token_expire_days: int = Field(
        7, gt=0, description="Stateful refresh token expiration in days (7 days = 604800s)"
    )
    refresh_cookie_name: str = Field(
        "refresh_token", description="HTTP-only cookie name carrying opaque refresh token"
    )
    refresh_cookie_path: str = Field(
        "/api/v1/auth", description="Cookie Path restriction for refresh and logout endpoints"
    )
    refresh_cookie_samesite: Literal["strict", "lax", "none"] = Field(
        "strict", description="SameSite policy for the refresh token cookie"
    )
    cookie_secure: bool | None = Field(
        default=None,
        description="Override Secure flag on auth cookies (defaults to True in prod/staging).",
    )
    allow_self_registration: bool = Field(
        True,
        description="Enable public self-service registration on POST /api/v1/auth/register",
    )
    auth_rate_limit_enabled: bool = Field(
        True, description="Enable Redis-backed rate limiting on authentication endpoints"
    )
    auth_login_rate_limit: int = Field(
        10, gt=0, description="Max login attempts per minute per IP+email"
    )
    auth_register_rate_limit: int = Field(
        5, gt=0, description="Max registrations per hour per IP"
    )
    auth_refresh_rate_limit: int = Field(
        30, gt=0, description="Max refresh calls per minute per IP"
    )

    @property
    def effective_cookie_secure(self) -> bool:
        """Return whether auth cookies must enforce the Secure attribute."""
        if self.cookie_secure is not None:
            return self.cookie_secure
        return self.environment.strip().lower() in {"production", "prod", "staging"}

    # Database Configuration (D-05, D-06)
    database_url: str = "postgresql+psycopg://iryx:iryx_password@localhost:5432/iryx_db"
    db_pool_size: int = Field(10, gt=0, description="SQLAlchemy permanent connection pool size")
    db_max_overflow: int = Field(20, ge=0, description="SQLAlchemy overflow connections limit")
    db_pool_timeout: int = Field(30, gt=0, description="Seconds to wait for a pooled connection")
    db_pool_recycle: int = Field(1800, ge=0, description="Recycle DB connections after N seconds")

    # Celery & Redis (D-08)
    redis_url: str = "redis://localhost:6379/0"
    celery_broker_url: str = "redis://localhost:6379/0"
    celery_result_backend: str = "redis://localhost:6379/0"

    # Evidence Storage (ADR-0005, ADR-0010)
    evidence_storage_path: str = "/data/evidence/"
    evidence_staging_path: str = ""
    max_evidence_size_gb: int = 16

    # LLM Settings (D-10, D-11)
    llm_provider: str = "openai_compatible"
    openai_api_base: str = "https://api.groq.com/openai/v1"
    openai_api_key: str = "dummy-key-for-local-dev"
    planner_model: str = "llama-3.3-70b-versatile"
    analyst_model: str = "llama-3.3-70b-versatile"
    rapporteur_model: str = "llama-3.3-70b-versatile"
    llm_timeout_seconds: int = 60
    llm_max_retries: int = 3
    analyst_max_tokens: int = Field(
        2048,
        gt=0,
        description="Max completion tokens requested by AnalystAgent per inference call",
    )
    rapporteur_max_tokens: int = Field(
        4096,
        gt=0,
        description="Max completion tokens requested by RapporteurAgent per inference call",
    )

    # Orchestration & Execution Budgets
    executor_timeout_seconds: int = Field(
        900,
        gt=0,
        description="Global wall-clock duration budget in seconds for ExecutorAgent (15 min)",
    )
    executor_max_concurrency: int = Field(
        4,
        ge=1,
        le=16,
        description="Maximum concurrent non-blocking tool steps executed by ExecutorAgent",
    )
    celery_investigation_soft_time_limit: int = Field(
        1200,
        gt=0,
        description="Celery soft time limit in seconds for investigation step tasks (20 min)",
    )
    celery_investigation_time_limit: int = Field(
        1260,
        gt=0,
        description="Celery hard time limit in seconds for investigation step tasks (21 min)",
    )

    # Optional per-role provider/endpoint overrides (OCP hybrid routing)
    planner_provider: str | None = None
    planner_api_base: str | None = None
    planner_api_key: str | None = None
    planner_timeout_seconds: int | None = None
    analyst_provider: str | None = None
    analyst_api_base: str | None = None
    analyst_api_key: str | None = None
    analyst_timeout_seconds: int | None = None
    rapporteur_provider: str | None = None
    rapporteur_api_base: str | None = None
    rapporteur_api_key: str | None = None
    rapporteur_timeout_seconds: int | None = None

    # Polling & Protocol (ADR-0008, D-24)
    polling_retry_after_seconds: int = 3

    # Volatility 3 (D-26)
    volatility_symbols_path: str = "/opt/volatility3/symbols"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: Any) -> list[str]:
        """Parse and normalize CORS origins (strip whitespace and trailing slashes)."""
        if isinstance(v, str):
            v_stripped = v.strip()
            if v_stripped.startswith("[") and v_stripped.endswith("]"):
                import json

                origins = json.loads(v_stripped)
                return [
                    str(origin).strip().rstrip("/") for origin in origins if str(origin).strip()
                ]
            return [origin.strip().rstrip("/") for origin in v.split(",") if origin.strip()]
        if isinstance(v, list):
            return [str(origin).strip().rstrip("/") for origin in v if str(origin).strip()]
        return v

    @model_validator(mode="after")
    def reject_default_jwt_secret_in_production(self) -> "Settings":
        """Refuse the bundled development JWT key when running in production."""
        default_jwt_secret = "change-me-in-production-use-a-strong-jwt-secret-key"
        environment = self.environment.strip().lower()
        if environment in {"production", "prod"} and self.jwt_secret_key == default_jwt_secret:
            raise ValueError(
                "JWT_SECRET_KEY must be explicitly set in production: the default "
                "development key is not allowed."
            )
        return self

    @model_validator(mode="after")
    def set_default_staging_path(self) -> "Settings":
        """Default evidence_staging_path to {evidence_storage_path}/staging if not set."""
        if not self.evidence_staging_path:
            base = self.evidence_storage_path.rstrip("/\\")
            self.evidence_staging_path = f"{base}/staging"
        return self


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
