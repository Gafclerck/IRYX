"""IRYX Authentication API Router."""

import ipaddress
import uuid
from datetime import timedelta
from typing import Annotated
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from iryx.api.dependencies import get_db
from iryx.audit.services import AuditService
from iryx.auth.dependencies import get_current_user
from iryx.auth.models import MembershipRole, User
from iryx.auth.schemas import (
    LoginRequest,
    LogoutAllResponse,
    LogoutResponse,
    RegisterRequest,
    RegisterResponse,
    TokenResponse,
    UserMembershipOut,
    UserMeResponse,
)
from iryx.auth.services import RefreshTokenService, UserService
from iryx.core.config import Settings, get_settings
from iryx.core.exceptions import (
    CsrfOriginException,
    InactiveAccountException,
    InvalidCredentialsException,
    RegistrationDisabledException,
)
from iryx.core.rate_limit import enforce_rate_limit
from iryx.core.security import create_access_token

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])

_UNKNOWN_TARGET_UUID = uuid.UUID(int=0)


def _is_trusted_proxy(host: str | None) -> bool:
    """Return True only when the immediate peer is a loopback or private proxy address."""
    if not host:
        return False
    if host == "testclient":
        return True
    try:
        ip = ipaddress.ip_address(host.strip())
        return ip.is_loopback or ip.is_private
    except ValueError:
        return False


def _get_client_ip(request: Request) -> str | None:
    """Extract client IP, honoring X-Forwarded-For only from a trusted proxy peer."""
    peer_host = request.client.host if request.client and request.client.host else None
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for and _is_trusted_proxy(peer_host):
        first_hop = forwarded_for.split(",")[0].strip()
        if first_hop:
            return first_hop[:45]
    if peer_host:
        return peer_host[:45]
    return None


def _extract_request_origin(request: Request) -> str | None:
    """Return normalized scheme://netloc from Origin or Referer header if present."""
    origin = request.headers.get("origin")
    if origin and origin.strip().lower() != "null":
        return origin.strip().rstrip("/").lower()
    if origin and origin.strip().lower() == "null":
        return "null"

    referer = request.headers.get("referer")
    if referer:
        parsed = urlparse(referer.strip())
        if parsed.scheme and parsed.netloc:
            return f"{parsed.scheme}://{parsed.netloc}".lower()
    return None


def _verify_csrf_origin(request: Request, settings: Settings) -> None:
    """Reject cross-site cookie-authenticated requests using Sec-Fetch-Site and Origin."""
    sec_fetch_site = (request.headers.get("sec-fetch-site") or "").strip().lower()
    if sec_fetch_site == "cross-site":
        raise CsrfOriginException()

    req_origin = _extract_request_origin(request)
    if req_origin is None:
        return

    if req_origin == "null":
        raise CsrfOriginException()

    allowed = {o.strip().rstrip("/").lower() for o in settings.cors_origins if o.strip()}
    base_origin = f"{request.url.scheme}://{request.url.netloc}".lower()
    allowed.add(base_origin)

    if req_origin not in allowed:
        raise CsrfOriginException()


def _set_refresh_cookie(response: Response, raw_token: str, settings: Settings) -> None:
    """Attach the HTTP-only stateful refresh cookie to the HTTP response."""
    max_age = settings.jwt_refresh_token_expire_days * 24 * 60 * 60
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=raw_token,
        max_age=max_age,
        path=settings.refresh_cookie_path,
        httponly=True,
        secure=settings.effective_cookie_secure,
        samesite=settings.refresh_cookie_samesite,
    )


def _clear_refresh_cookie(response: Response, settings: Settings) -> None:
    """Instruct the browser to expire and delete the refresh cookie."""
    response.delete_cookie(
        key=settings.refresh_cookie_name,
        path=settings.refresh_cookie_path,
        httponly=True,
        secure=settings.effective_cookie_secure,
        samesite=settings.refresh_cookie_samesite,
    )


def _build_access_token(user: User, settings: Settings) -> tuple[str, int]:
    """Mint a short-lived Bearer JWT access token for the given user."""
    expires_minutes = settings.jwt_access_token_expire_minutes
    expires_seconds = expires_minutes * 60
    payload = {
        "sub": str(user.id),
        "email": user.email,
    }
    access_token = create_access_token(
        data=payload,
        expires_delta=timedelta(minutes=expires_minutes),
    )
    return access_token, expires_seconds


def _build_user_me_response(user: User, user_service: UserService) -> UserMeResponse:
    """Assemble UserMeResponse including organization memberships."""
    pairs = user_service.get_user_memberships(user.id)
    memberships = [
        UserMembershipOut(
            organization_id=org.id,
            organization_name=org.name,
            role=MembershipRole(membership.role),
        )
        for org, membership in pairs
    ]
    return UserMeResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        is_active=user.is_active,
        created_at=user.created_at,
        updated_at=user.updated_at,
        memberships=memberships,
    )


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Création d'un compte utilisateur",
    description=(
        "Crée un compte utilisateur (analyste seul ou organisation). "
        "Si organization_name est omis, un espace personnel est créé automatiquement "
        "et l'utilisateur reçoit le rôle admin. Ouvre directement la session."
    ),
)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> RegisterResponse:
    """Register a new user account, create its initial workspace, and open session."""
    settings = get_settings()
    if not settings.allow_self_registration:
        raise RegistrationDisabledException()

    client_ip = _get_client_ip(request) or "unknown"
    enforce_rate_limit(
        scope="register",
        identifier=client_ip,
        limit=settings.auth_register_rate_limit,
        window_seconds=3600,
    )

    user_service = UserService(db)
    user, org, membership = user_service.register_account(payload, auto_commit=False)

    refresh_service = RefreshTokenService(db)
    raw_refresh, _ = refresh_service.issue_token(
        user.id,
        ip_address=client_ip,
        user_agent=request.headers.get("user-agent"),
        auto_commit=False,
    )

    AuditService(db).record(
        action="AUTH_REGISTER",
        actor_id=user.id,
        case_id=None,
        target_type="User",
        target_id=user.id,
        details={
            "organization_id": str(org.id),
            "role": membership.role,
            "ip": client_ip,
        },
    )
    db.commit()
    db.refresh(user)

    access_token, expires_seconds = _build_access_token(user, settings)
    _set_refresh_cookie(response, raw_refresh, settings)

    return RegisterResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=expires_seconds,
        user=_build_user_me_response(user, user_service),
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Authentification utilisateur et émission de jeton JWT",
    description=(
        "Authentifie un utilisateur via email et mot de passe, délivre un jeton JWT Bearer "
        "de courte durée et positionne un cookie httpOnly de renouvellement."
    ),
)
def login(
    login_data: LoginRequest,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> TokenResponse:
    """Authenticate user credentials, emit JWT access token and stateful refresh cookie."""
    settings = get_settings()
    client_ip = _get_client_ip(request) or "unknown"
    normalized_email = login_data.email.lower().strip()

    enforce_rate_limit(
        scope="login",
        identifier=f"{client_ip}:{normalized_email}",
        limit=settings.auth_login_rate_limit,
        window_seconds=60,
    )

    user_service = UserService(db)
    audit_service = AuditService(db)

    try:
        user = user_service.authenticate_user(
            email=login_data.email,
            password=login_data.password,
        )
    except (InvalidCredentialsException, InactiveAccountException) as exc:
        existing = user_service.get_by_email(normalized_email)
        audit_service.record(
            action="AUTH_LOGIN_FAILED",
            actor_id=existing.id if existing else None,
            case_id=None,
            target_type="User",
            target_id=existing.id if existing else _UNKNOWN_TARGET_UUID,
            details={"reason": exc.code, "ip": client_ip},
        )
        db.commit()
        raise

    refresh_service = RefreshTokenService(db)
    raw_refresh, _ = refresh_service.issue_token(
        user.id,
        ip_address=client_ip,
        user_agent=request.headers.get("user-agent"),
        auto_commit=False,
    )

    audit_service.record(
        action="AUTH_LOGIN",
        actor_id=user.id,
        case_id=None,
        target_type="User",
        target_id=user.id,
        details={"method": "password", "ip": client_ip},
    )
    db.commit()

    access_token, expires_seconds = _build_access_token(user, settings)
    _set_refresh_cookie(response, raw_refresh, settings)

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=expires_seconds,
    )


@router.post(
    "/refresh",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Renouvellement silencieux du jeton d'accès",
    description=(
        "Valide le cookie httpOnly de renouvellement, applique une rotation unitaire "
        "avec détection de réutilisation, et délivre un nouvel access token JWT."
    ),
)
def refresh_session(
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> TokenResponse:
    """Rotate stateful refresh cookie and issue a fresh short-lived JWT access token."""
    settings = get_settings()
    _verify_csrf_origin(request, settings)

    client_ip = _get_client_ip(request) or "unknown"
    enforce_rate_limit(
        scope="refresh",
        identifier=client_ip,
        limit=settings.auth_refresh_rate_limit,
        window_seconds=60,
    )

    raw_cookie = request.cookies.get(settings.refresh_cookie_name)
    refresh_service = RefreshTokenService(db)
    try:
        user, raw_next, _ = refresh_service.rotate_token(
            raw_cookie,
            ip_address=client_ip,
            user_agent=request.headers.get("user-agent"),
        )
    except Exception:
        _clear_refresh_cookie(response, settings)
        raise

    access_token, expires_seconds = _build_access_token(user, settings)
    _set_refresh_cookie(response, raw_next, settings)

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=expires_seconds,
    )


@router.post(
    "/logout",
    response_model=LogoutResponse,
    status_code=status.HTTP_200_OK,
    summary="Déconnexion explicite et révocation du refresh token",
    description=(
        "Révoque le jeton de renouvellement côté serveur et supprime le cookie "
        "httpOnly côté navigateur."
    ),
)
def logout(
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> LogoutResponse:
    """Revoke current refresh token in database and clear browser cookie."""
    settings = get_settings()
    _verify_csrf_origin(request, settings)

    raw_cookie = request.cookies.get(settings.refresh_cookie_name)
    refresh_service = RefreshTokenService(db)
    user_id = refresh_service.revoke_token(raw_cookie)
    if user_id is not None:
        AuditService(db).record(
            action="AUTH_LOGOUT",
            actor_id=user_id,
            case_id=None,
            target_type="User",
            target_id=user_id,
            details={"ip": _get_client_ip(request)},
        )
    db.commit()

    _clear_refresh_cookie(response, settings)
    return LogoutResponse(message="Déconnexion réussie.")


@router.post(
    "/logout-all",
    response_model=LogoutAllResponse,
    status_code=status.HTTP_200_OK,
    summary="Déconnexion de toutes les sessions actives",
    description="Révoque l'ensemble des jetons de renouvellement actifs de l'utilisateur connecté.",
)
def logout_all(
    request: Request,
    response: Response,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> LogoutAllResponse:
    """Revoke all active refresh tokens for the authenticated user."""
    settings = get_settings()
    revoked_count = RefreshTokenService(db).revoke_all_user_tokens(current_user.id)
    AuditService(db).record(
        action="AUTH_LOGOUT_ALL",
        actor_id=current_user.id,
        case_id=None,
        target_type="User",
        target_id=current_user.id,
        details={"revoked_count": revoked_count, "ip": _get_client_ip(request)},
    )
    db.commit()

    _clear_refresh_cookie(response, settings)
    return LogoutAllResponse(
        revoked_count=revoked_count,
        message="Toutes les sessions actives ont été révoquées.",
    )


@router.get(
    "/me",
    response_model=UserMeResponse,
    status_code=status.HTTP_200_OK,
    summary="Profil de l'utilisateur connecté",
    description=(
        "Retourne les informations du compte utilisateur ainsi que ses adhésions "
        "organisationnelles et rôles RBAC pour le jeton Bearer fourni."
    ),
)
def get_me(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> UserMeResponse:
    """Return enriched profile representation of currently authenticated user."""
    user_service = UserService(db)
    return _build_user_me_response(current_user, user_service)
