"""IRYX Authentication and Identity Management Module."""

from iryx.auth.dependencies import get_current_user
from iryx.auth.models import Membership, MembershipRole, Organization, RefreshToken, User
from iryx.auth.router import router
from iryx.auth.schemas import (
    LoginRequest,
    LogoutAllResponse,
    LogoutResponse,
    MembershipCreate,
    MembershipResponse,
    OrganizationCreate,
    OrganizationResponse,
    RegisterRequest,
    RegisterResponse,
    TokenResponse,
    UserCreate,
    UserMembershipOut,
    UserMeResponse,
    UserResponse,
)
from iryx.auth.services import (
    RefreshTokenService,
    UserService,
    authenticate_user,
    create_user,
    get_user_by_email,
    get_user_by_id,
)

__all__ = [
    "LoginRequest",
    "LogoutAllResponse",
    "LogoutResponse",
    "Membership",
    "MembershipCreate",
    "MembershipResponse",
    "MembershipRole",
    "Organization",
    "OrganizationCreate",
    "OrganizationResponse",
    "RefreshToken",
    "RefreshTokenService",
    "RegisterRequest",
    "RegisterResponse",
    "TokenResponse",
    "User",
    "UserCreate",
    "UserMembershipOut",
    "UserMeResponse",
    "UserResponse",
    "UserService",
    "authenticate_user",
    "create_user",
    "get_current_user",
    "get_user_by_email",
    "get_user_by_id",
    "router",
]
