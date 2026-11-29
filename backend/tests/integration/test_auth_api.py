"""Integration tests for Authentication API endpoints."""

import uuid
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from iryx.api.dependencies import get_db
from iryx.audit.models import AuditEvent
from iryx.auth.models import MembershipRole, RefreshToken, User
from iryx.auth.schemas import UserCreate
from iryx.auth.services import UserService
from iryx.core.config import get_settings
from iryx.core.security import create_access_token, decode_access_token, hash_refresh_token
from iryx.db.base import Base
from iryx.main import app


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    """Provide an in-memory SQLite database session isolated for integration testing."""
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = TestingSessionLocal()

    # Override the database dependency in FastAPI application
    def override_get_db() -> Generator[Session, None, None]:
        yield session

    app.dependency_overrides[get_db] = override_get_db

    try:
        yield session
    finally:
        app.dependency_overrides.pop(get_db, None)
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture
def active_user(db_session: Session) -> User:
    """Create and return an active registered test user."""
    user_service = UserService(db_session)
    return user_service.create_user(
        UserCreate(
            email="analyst@iryx.local",
            password="SecurePassword123!",
            full_name="Analyste Test",
        )
    )


@pytest.fixture
def inactive_user(db_session: Session) -> User:
    """Create and return an inactive test user."""
    user_service = UserService(db_session)
    user = user_service.create_user(
        UserCreate(email="disabled@iryx.local", password="SecurePassword123!")
    )
    user.is_active = False
    db_session.commit()
    db_session.refresh(user)
    return user


def test_login_nominal_success(
    client: TestClient, db_session: Session, active_user: User
) -> None:
    """Verify POST /api/v1/auth/login returns HTTP 200, expires_in=900, and refresh cookie."""
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@iryx.local", "password": "SecurePassword123!"},
    )

    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 900

    # Validate decoded JWT claims and cryptographic integrity
    payload = decode_access_token(data["access_token"])
    assert payload["sub"] == str(active_user.id)
    assert payload["email"] == "analyst@iryx.local"
    assert payload["type"] == "access"
    assert isinstance(payload["iat"], int)
    assert isinstance(payload["exp"], int)
    assert payload["exp"] - payload["iat"] == 900

    # Validate HTTP-only stateful refresh cookie & hashed DB row
    set_cookie = response.headers.get("set-cookie", "")
    assert "refresh_token=" in set_cookie
    assert "HttpOnly" in set_cookie
    assert "Path=/api/v1/auth" in set_cookie
    assert "samesite=strict" in set_cookie.lower()
    raw_refresh = response.cookies.get("refresh_token")
    assert raw_refresh

    token_row = db_session.scalars(
        select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(raw_refresh))
    ).first()
    assert token_row is not None
    assert token_row.user_id == active_user.id
    assert token_row.revoked_at is None


def test_login_email_case_insensitivity(client: TestClient, active_user: User) -> None:
    """Verify login succeeds even when email casing or surrounding whitespace differs."""
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "  ANALYST@IRYX.LOCAL  ", "password": "SecurePassword123!"},
    )

    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data


def test_login_invalid_password_returns_401(client: TestClient, active_user: User) -> None:
    """Verify incorrect password returns HTTP 401 with INVALID_CREDENTIALS error envelope."""
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@iryx.local", "password": "WrongPassword999!"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "INVALID_CREDENTIALS",
            "message": "Identifiants invalides.",
        }
    }


def test_login_unknown_email_returns_401(client: TestClient, active_user: User) -> None:
    """Verify unknown email returns identical HTTP 401 without revealing non-existence."""
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "nonexistent@iryx.local", "password": "SecurePassword123!"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "INVALID_CREDENTIALS",
            "message": "Identifiants invalides.",
        }
    }


def test_login_inactive_user_returns_403(client: TestClient, inactive_user: User) -> None:
    """Verify valid credentials for inactive user returns HTTP 403 with INACTIVE_ACCOUNT."""
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "disabled@iryx.local", "password": "SecurePassword123!"},
    )

    assert response.status_code == 403
    assert response.json() == {
        "error": {
            "code": "INACTIVE_ACCOUNT",
            "message": "Compte utilisateur inactif.",
        }
    }


def test_login_validation_errors(client: TestClient) -> None:
    """Verify malformed requests return HTTP 422 with standardized VALIDATION_ERROR envelope."""
    # Malformed email
    r1 = client.post(
        "/api/v1/auth/login",
        json={"email": "not-an-email", "password": "ValidPassword123!"},
    )
    assert r1.status_code == 422
    assert r1.json()["error"]["code"] == "VALIDATION_ERROR"

    # Missing password
    r2 = client.post("/api/v1/auth/login", json={"email": "analyst@iryx.local"})
    assert r2.status_code == 422
    assert r2.json()["error"]["code"] == "VALIDATION_ERROR"

    # Empty payload
    r3 = client.post("/api/v1/auth/login", json={})
    assert r3.status_code == 422
    assert r3.json()["error"]["code"] == "VALIDATION_ERROR"


def test_get_me_nominal_success(client: TestClient, active_user: User) -> None:
    """Verify GET /api/v1/auth/me returns UserResponse for valid Bearer token."""
    token = create_access_token(data={"sub": str(active_user.id), "email": active_user.email})

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == str(active_user.id)
    assert data["email"] == active_user.email
    assert data["is_active"] is True
    assert "created_at" in data
    assert "updated_at" in data
    assert "hashed_password" not in data


def test_get_me_missing_authorization_header(client: TestClient) -> None:
    """Verify GET /api/v1/auth/me returns HTTP 401 UNAUTHORIZED when no header is supplied."""
    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "UNAUTHORIZED",
            "message": "Authentification requise.",
        }
    }


def test_get_me_malformed_authorization_header(client: TestClient) -> None:
    """Verify GET /api/v1/auth/me returns HTTP 401 UNAUTHORIZED for non-Bearer schemes."""
    # Basic auth scheme
    r1 = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Basic dXNlcjpwYXNz"},
    )
    assert r1.status_code == 401
    assert r1.json()["error"]["code"] == "UNAUTHORIZED"

    # Bearer scheme with empty token
    r2 = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer "},
    )
    assert r2.status_code == 401
    assert r2.json()["error"]["code"] == "UNAUTHORIZED"


def test_get_me_expired_token(client: TestClient, active_user: User) -> None:
    """Verify GET /api/v1/auth/me returns HTTP 401 INVALID_TOKEN for expired token."""
    expired_token = create_access_token(
        data={"sub": str(active_user.id), "email": active_user.email},
        expires_delta=timedelta(seconds=-30),
    )

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "INVALID_TOKEN",
            "message": "Jeton d'authentification invalide ou expiré.",
        }
    }


def test_get_me_tampered_signature(client: TestClient, active_user: User) -> None:
    """Verify GET /api/v1/auth/me returns HTTP 401 INVALID_TOKEN for forged signature."""
    valid_token = create_access_token(data={"sub": str(active_user.id), "email": active_user.email})
    tampered_token = valid_token[:-4] + "xxxx"

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tampered_token}"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "INVALID_TOKEN",
            "message": "Jeton d'authentification invalide ou expiré.",
        }
    }


def test_get_me_deleted_or_unknown_user(client: TestClient, db_session: Session) -> None:
    """Verify GET /api/v1/auth/me returns HTTP 401 USER_NOT_FOUND when user ID does not exist."""
    non_existent_id = str(uuid.uuid4())
    token = create_access_token(data={"sub": non_existent_id, "email": "ghost@iryx.local"})

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "USER_NOT_FOUND",
            "message": "Utilisateur introuvable.",
        }
    }


def test_get_me_deactivated_user(client: TestClient, inactive_user: User) -> None:
    """Verify GET /api/v1/auth/me returns HTTP 403 INACTIVE_ACCOUNT for deactivated user."""
    token = create_access_token(data={"sub": str(inactive_user.id), "email": inactive_user.email})

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert response.json() == {
        "error": {
            "code": "INACTIVE_ACCOUNT",
            "message": "Compte utilisateur inactif.",
        }
    }


def test_get_me_missing_sub_claim(client: TestClient) -> None:
    """Verify token missing sub claim is rejected with HTTP 401 INVALID_TOKEN."""
    token = jwt.encode(
        {"email": "no-sub@iryx.local", "exp": 2000000000},
        get_settings().jwt_secret_key,
        algorithm="HS256",
    )
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "INVALID_TOKEN",
            "message": "Jeton d'authentification invalide ou expiré.",
        }
    }
    assert response.headers.get("WWW-Authenticate") == "Bearer"


def test_get_me_non_uuid_sub_claim(client: TestClient) -> None:
    """Verify token with non-UUID sub claim is rejected with HTTP 401 INVALID_TOKEN."""
    token = jwt.encode(
        {"sub": "not-a-valid-uuid", "email": "invalid-sub@iryx.local", "exp": 2000000000},
        get_settings().jwt_secret_key,
        algorithm="HS256",
    )
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "error": {
            "code": "INVALID_TOKEN",
            "message": "Jeton d'authentification invalide ou expiré.",
        }
    }
    assert response.headers.get("WWW-Authenticate") == "Bearer"


def test_register_solo_analyst_without_organization_name(
    client: TestClient, db_session: Session
) -> None:
    """Solo analyst registration without organization_name creates personal org with admin role."""
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "solo.analyst@iryx.local",
            "password": "StrongPassword123!",
            "full_name": "Amina Diallo",
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 900
    assert data["access_token"]
    assert data["user"]["email"] == "solo.analyst@iryx.local"
    assert data["user"]["full_name"] == "Amina Diallo"
    assert len(data["user"]["memberships"]) == 1
    membership = data["user"]["memberships"][0]
    assert membership["role"] == MembershipRole.ADMIN.value
    assert "Amina Diallo" in membership["organization_name"]
    assert response.cookies.get("refresh_token")

    # Verify the newly registered admin can immediately create a case in their workspace
    org_id = membership["organization_id"]
    case_resp = client.post(
        f"/api/v1/organizations/{org_id}/cases",
        headers={"Authorization": f"Bearer {data['access_token']}"},
        json={"title": "Premier dossier solo", "description": "Investigation autonome"},
    )
    assert case_resp.status_code == 201


def test_register_with_explicit_organization_name(
    client: TestClient, db_session: Session
) -> None:
    """Registration with organization_name creates that organization and assigns admin role."""
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "lead@cert-afrique.org",
            "password": "StrongPassword123!",
            "full_name": "Koffi Mensah",
            "organization_name": "CERT Afrique",
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert len(data["user"]["memberships"]) == 1
    assert data["user"]["memberships"][0]["organization_name"] == "CERT Afrique"
    assert data["user"]["memberships"][0]["role"] == MembershipRole.ADMIN.value


def test_register_blank_organization_name_falls_back_to_personal_space(
    client: TestClient, db_session: Session
) -> None:
    """Whitespace-only organization_name behaves as omitted and creates a personal workspace."""
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "blank.org@iryx.local",
            "password": "StrongPassword123!",
            "full_name": "Saliou Bah",
            "organization_name": "   ",
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["user"]["memberships"][0]["organization_name"] == "Espace personnel — Saliou Bah"
    assert data["user"]["memberships"][0]["role"] == MembershipRole.ADMIN.value


def test_register_rejects_weak_password_and_duplicate_email(
    client: TestClient, db_session: Session
) -> None:
    """Verify ADR-0006 password complexity and 409 duplicate email enforcement."""
    weak = client.post(
        "/api/v1/auth/register",
        json={
            "email": "weak@iryx.local",
            "password": "onlylowercasepassword",
            "full_name": "Weak Pass",
        },
    )
    assert weak.status_code == 422
    assert weak.json()["error"]["code"] == "VALIDATION_ERROR"

    ok = client.post(
        "/api/v1/auth/register",
        json={
            "email": "dup@iryx.local",
            "password": "StrongPassword123!",
            "full_name": "First User",
        },
    )
    assert ok.status_code == 201

    dup = client.post(
        "/api/v1/auth/register",
        json={
            "email": "DUP@IRYX.LOCAL",
            "password": "StrongPassword123!",
            "full_name": "Second User",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "USER_ALREADY_EXISTS"


def test_register_disabled_returns_403(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Verify ALLOW_SELF_REGISTRATION=false blocks self-registration cleanly."""
    monkeypatch.setenv("ALLOW_SELF_REGISTRATION", "false")
    get_settings.cache_clear()

    resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": "blocked.reg@iryx.local",
            "password": "StrongPassword123!",
            "full_name": "Blocked User",
        },
    )
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "REGISTRATION_DISABLED"


def test_refresh_rotates_token_and_detects_reuse(
    client: TestClient, db_session: Session, active_user: User
) -> None:
    """Verify refresh token rotation and full family revocation on replay outside grace window."""
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@iryx.local", "password": "SecurePassword123!"},
    )
    assert login_resp.status_code == 200
    old_refresh = login_resp.cookies.get("refresh_token")
    assert old_refresh

    refresh_resp = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://localhost:3000"},
    )
    assert refresh_resp.status_code == 200
    refresh_data = refresh_resp.json()
    assert refresh_data["expires_in"] == 900
    new_refresh = refresh_resp.cookies.get("refresh_token")
    assert new_refresh
    assert new_refresh != old_refresh

    # Age the revoked timestamp beyond the 5-second grace window to simulate delayed token theft
    old_row = db_session.scalars(
        select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(old_refresh))
    ).first()
    assert old_row is not None
    old_row.revoked_at = datetime.now(UTC) - timedelta(seconds=30)
    db_session.commit()

    # Replay the stolen old token -> rejected and revokes entire family
    client.cookies.set("refresh_token", old_refresh)
    replay_resp = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://localhost:3000"},
    )
    assert replay_resp.status_code == 401

    # Verify the legitimate rotated token in the same family is now also revoked
    client.cookies.set("refresh_token", new_refresh)
    after_compromise = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://localhost:3000"},
    )
    assert after_compromise.status_code == 401

    audit_event = db_session.scalars(
        select(AuditEvent).where(AuditEvent.action == "AUTH_REFRESH_REUSE_DETECTED")
    ).first()
    assert audit_event is not None
    assert audit_event.actor_id == active_user.id


def test_refresh_csrf_origin_rejection(client: TestClient, active_user: User) -> None:
    """Verify cross-site Origin or Sec-Fetch-Site is rejected with HTTP 403."""
    client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@iryx.local", "password": "SecurePassword123!"},
    )

    bad_origin = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://malicious-site.local"},
    )
    assert bad_origin.status_code == 403
    assert bad_origin.json()["error"]["code"] == "CSRF_ORIGIN_REJECTED"

    cross_site = client.post(
        "/api/v1/auth/refresh",
        headers={"Sec-Fetch-Site": "cross-site"},
    )
    assert cross_site.status_code == 403
    assert cross_site.json()["error"]["code"] == "CSRF_ORIGIN_REJECTED"


def test_logout_and_logout_all_revoke_sessions(
    client: TestClient, db_session: Session, active_user: User
) -> None:
    """Verify /logout revokes current token and /logout-all revokes every active session."""
    login1 = client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@iryx.local", "password": "SecurePassword123!"},
    )
    token1 = login1.json()["access_token"]
    refresh1 = login1.cookies.get("refresh_token")
    assert refresh1

    client.cookies.set("refresh_token", refresh1)
    logout_resp = client.post(
        "/api/v1/auth/logout",
        headers={"Origin": "http://localhost:3000"},
    )
    assert logout_resp.status_code == 200
    assert logout_resp.json()["message"] == "Déconnexion réussie."

    # Reusing revoked refresh token after logout fails
    client.cookies.set("refresh_token", refresh1)
    after_logout = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://localhost:3000"},
    )
    assert after_logout.status_code == 401

    # Open two new sessions and revoke all via /logout-all
    s1 = client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@iryx.local", "password": "SecurePassword123!"},
    ).cookies.get("refresh_token")
    s2 = client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@iryx.local", "password": "SecurePassword123!"},
    ).cookies.get("refresh_token")
    assert s1 and s2

    all_resp = client.post(
        "/api/v1/auth/logout-all",
        headers={"Authorization": f"Bearer {token1}"},
    )
    assert all_resp.status_code == 200
    assert all_resp.json()["revoked_count"] == 2

    client.cookies.set("refresh_token", s1)
    assert (
        client.post(
            "/api/v1/auth/refresh",
            headers={"Origin": "http://localhost:3000"},
        ).status_code
        == 401
    )
    client.cookies.set("refresh_token", s2)
    assert (
        client.post(
            "/api/v1/auth/refresh",
            headers={"Origin": "http://localhost:3000"},
        ).status_code
        == 401
    )


def test_login_rate_limiting_returns_429(
    client: TestClient, active_user: User, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Verify login rate limiter blocks repeated brute-force attempts with HTTP 429."""
    monkeypatch.setenv("AUTH_LOGIN_RATE_LIMIT", "2")
    get_settings.cache_clear()

    for _ in range(2):
        r = client.post(
            "/api/v1/auth/login",
            json={"email": "analyst@iryx.local", "password": "WrongPassword999!"},
        )
        assert r.status_code == 401

    blocked = client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@iryx.local", "password": "SecurePassword123!"},
    )
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"


def test_get_me_includes_full_name_and_memberships(
    client: TestClient, db_session: Session
) -> None:
    """Verify GET /api/v1/auth/me exposes full_name and organization memberships."""
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "me.test@iryx.local",
            "password": "StrongPassword123!",
            "full_name": "Nadia Kouassi",
            "organization_name": "SOC Abidjan",
        },
    )
    assert reg.status_code == 201
    access_token = reg.json()["access_token"]

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert me_resp.status_code == 200
    me_data = me_resp.json()
    assert me_data["email"] == "me.test@iryx.local"
    assert me_data["full_name"] == "Nadia Kouassi"
    assert len(me_data["memberships"]) == 1
    assert me_data["memberships"][0]["organization_name"] == "SOC Abidjan"
    assert me_data["memberships"][0]["role"] == "admin"
