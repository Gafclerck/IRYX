"""IRYX Authentication and User Pydantic Schemas."""

import uuid
from datetime import datetime

import email_validator
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from iryx.auth.models import MembershipRole

# Allow .local domain for IRYX environment per architectural specifications
if "local" in email_validator.SPECIAL_USE_DOMAIN_NAMES:
    email_validator.SPECIAL_USE_DOMAIN_NAMES = [
        d for d in email_validator.SPECIAL_USE_DOMAIN_NAMES if d != "local"
    ]


def _normalize_email_value(v: object) -> object:
    """Strip leading/trailing whitespace and convert email to lowercase."""
    if isinstance(v, str):
        return v.strip().lower()
    return v


def _validate_password_complexity(v: str) -> str:
    """Enforce ADR-0006 password complexity: upper, lower, digit, and special character."""
    has_upper = any(ch.isupper() for ch in v)
    has_lower = any(ch.islower() for ch in v)
    has_digit = any(ch.isdigit() for ch in v)
    has_special = any(not ch.isalnum() for ch in v)
    if not (has_upper and has_lower and has_digit and has_special):
        raise ValueError(
            "Le mot de passe doit contenir au moins 12 caractères, dont une majuscule, "
            "une minuscule, un chiffre et un caractère spécial."
        )
    return v


class UserCreate(BaseModel):
    """Schema for internal/admin user creation."""

    email: EmailStr = Field(
        ...,
        max_length=255,
        description="Adresse email de l'utilisateur (normalisée, max 255 caractères).",
    )
    password: str = Field(
        ...,
        min_length=12,
        max_length=128,
        description="Mot de passe d'au moins 12 caractères et maximum 128 caractères.",
    )
    full_name: str | None = Field(
        default=None,
        max_length=255,
        description="Nom complet de l'utilisateur (optionnel).",
    )

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v: object) -> object:
        return _normalize_email_value(v)

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_full_name(cls, v: object) -> object:
        if isinstance(v, str):
            stripped = v.strip()
            return stripped or None
        return v


class RegisterRequest(BaseModel):
    """Schema for self-service user registration (solo analyst or organization)."""

    email: EmailStr = Field(
        ...,
        max_length=255,
        description="Adresse email professionnelle de l'utilisateur.",
    )
    password: str = Field(
        ...,
        min_length=12,
        max_length=128,
        description="Mot de passe robuste (>= 12 car., majuscule, minuscule, chiffre, spécial).",
    )
    full_name: str = Field(
        ...,
        min_length=1,
        max_length=255,
        description="Nom complet de l'analyste ou de l'administrateur.",
    )
    organization_name: str | None = Field(
        default=None,
        max_length=255,
        description=(
            "Nom de l'organisation (optionnel). S'il est omis, un espace personnel "
            "est créé automatiquement avec l'utilisateur comme administrateur."
        ),
    )

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v: object) -> object:
        return _normalize_email_value(v)

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_required_full_name(cls, v: object) -> object:
        if isinstance(v, str):
            stripped = v.strip()
            if not stripped:
                raise ValueError("Le nom complet est obligatoire.")
            return stripped
        return v

    @field_validator("organization_name", mode="before")
    @classmethod
    def normalize_optional_org_name(cls, v: object) -> object:
        if isinstance(v, str):
            stripped = v.strip()
            return stripped or None
        return v

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        return _validate_password_complexity(v)


class UserResponse(BaseModel):
    """Public user representation excluding sensitive authentication credentials."""

    id: uuid.UUID
    email: EmailStr
    full_name: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserMembershipOut(BaseModel):
    """Organization membership summary attached to /auth/me and /auth/register."""

    organization_id: uuid.UUID
    organization_name: str
    role: MembershipRole


class UserMeResponse(UserResponse):
    """Enriched authenticated user profile including active organization memberships."""

    memberships: list[UserMembershipOut] = Field(default_factory=list)


class LoginRequest(BaseModel):
    """Schema for user authentication and session opening request."""

    email: EmailStr = Field(
        ...,
        max_length=255,
        description="Adresse email de l'utilisateur.",
    )
    password: str = Field(
        ...,
        min_length=1,
        max_length=128,
        description="Mot de passe de l'utilisateur.",
    )

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v: object) -> object:
        return _normalize_email_value(v)


class TokenResponse(BaseModel):
    """Schema for successful authentication response containing JWT bearer token."""

    access_token: str = Field(..., description="Jeton d'accès JWT signé (HS256).")
    token_type: str = Field("bearer", description="Type de jeton (bearer).")
    expires_in: int = Field(..., description="Durée de validité du jeton en secondes (900s).")


class RegisterResponse(TokenResponse):
    """Schema returned after account registration and automatic session opening."""

    user: UserMeResponse


class LogoutResponse(BaseModel):
    """Schema returned upon explicit logout."""

    message: str


class LogoutAllResponse(BaseModel):
    """Schema returned upon global session revocation."""

    revoked_count: int
    message: str


class OrganizationCreate(BaseModel):
    """Schema for organization registration and tenant creation."""

    name: str = Field(
        ...,
        min_length=1,
        max_length=255,
        description="Nom de l'organisation cliente ou équipe de sécurité.",
    )

    @field_validator("name", mode="before")
    @classmethod
    def normalize_name(cls, v: object) -> object:
        """Strip leading and trailing whitespace from organization name."""
        if isinstance(v, str):
            v = v.strip()
            if not v:
                raise ValueError("Organization name cannot be empty or whitespace only.")
        return v


class OrganizationResponse(BaseModel):
    """Public organization representation."""

    id: uuid.UUID
    name: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MembershipCreate(BaseModel):
    """Schema for adding a user to an organization with a specific RBAC role."""

    organization_id: uuid.UUID = Field(
        ...,
        description="Identifiant UUID de l'organisation.",
    )
    user_id: uuid.UUID = Field(
        ...,
        description="Identifiant UUID de l'utilisateur.",
    )
    role: MembershipRole = Field(
        ...,
        description="Rôle attribué ('admin', 'analyst', 'investigator', 'viewer').",
    )


class MembershipResponse(BaseModel):
    """Public representation of an organization membership."""

    id: uuid.UUID
    organization_id: uuid.UUID
    user_id: uuid.UUID
    role: MembershipRole
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
