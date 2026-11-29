"""IRYX User Management, Refresh Token Rotation, and Authentication Services."""

import logging
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from iryx.audit.services import AuditService
from iryx.auth.models import Membership, MembershipRole, Organization, RefreshToken, User
from iryx.auth.schemas import RegisterRequest, UserCreate
from iryx.core.config import get_settings
from iryx.core.exceptions import (
    InactiveAccountException,
    InvalidCredentialsException,
    InvalidTokenException,
    UserAlreadyExistsException,
)
from iryx.core.security import (
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)

logger = logging.getLogger("iryx.auth.services")

REFRESH_REUSE_GRACE_SECONDS = 5


def _ensure_utc(dt: datetime) -> datetime:
    """Attach UTC tzinfo when reading naive datetimes (e.g. SQLite in tests)."""
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)


class UserService:
    """Service handling User business logic, persistence, and authentication."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_email(self, email: str) -> User | None:
        """Retrieve a user by normalized email address."""
        if not email or not isinstance(email, str):
            return None
        normalized_email = email.lower().strip()
        stmt = select(User).where(User.email == normalized_email)
        return self.db.scalars(stmt).first()

    def get_by_id(self, user_id: uuid.UUID) -> User | None:
        """Retrieve a user by its unique identifier."""
        if not user_id:
            return None
        return self.db.get(User, user_id)

    def create_user(self, user_create: UserCreate, auto_commit: bool = True) -> User:
        """Create a new user with hashed password and uniqueness enforcement.

        Raises UserAlreadyExistsException (HTTP 409) if email is already taken.
        """
        normalized_email = user_create.email.lower().strip()

        existing_user = self.get_by_email(normalized_email)
        if existing_user is not None:
            raise UserAlreadyExistsException()

        hashed = hash_password(user_create.password)

        new_user = User(
            email=normalized_email,
            full_name=user_create.full_name,
            hashed_password=hashed,
            is_active=True,
        )

        self.db.add(new_user)
        try:
            if auto_commit:
                self.db.commit()
                self.db.refresh(new_user)
            else:
                self.db.flush()
            return new_user
        except IntegrityError as exc:
            self.db.rollback()
            if self.get_by_email(normalized_email) is not None:
                logger.warning(
                    "IntegrityError encountered due to duplicate email=%s",
                    normalized_email,
                    extra={"context": {"email": normalized_email}},
                )
                raise UserAlreadyExistsException() from exc
            logger.warning(
                "IntegrityError encountered during user creation: %s",
                str(exc),
                extra={"context": {"email": normalized_email}},
            )
            raise
        except Exception:
            self.db.rollback()
            raise

    def register_account(
        self,
        payload: RegisterRequest,
        auto_commit: bool = True,
    ) -> tuple[User, Organization, Membership]:
        """Atomically create User, Organization (provided or personal), and admin Membership."""
        normalized_email = payload.email.lower().strip()
        if self.get_by_email(normalized_email) is not None:
            raise UserAlreadyExistsException()

        hashed = hash_password(payload.password)
        new_user = User(
            email=normalized_email,
            full_name=payload.full_name,
            hashed_password=hashed,
            is_active=True,
        )

        org_name = (
            payload.organization_name
            if payload.organization_name
            else f"Espace personnel — {payload.full_name}"[:255]
        )
        new_org = Organization(name=org_name)

        self.db.add(new_user)
        self.db.add(new_org)
        try:
            self.db.flush()
            membership = Membership(
                organization_id=new_org.id,
                user_id=new_user.id,
                role=MembershipRole.ADMIN.value,
            )
            self.db.add(membership)
            self.db.flush()

            if auto_commit:
                self.db.commit()
                self.db.refresh(new_user)
                self.db.refresh(new_org)
                self.db.refresh(membership)
            return new_user, new_org, membership
        except IntegrityError as exc:
            self.db.rollback()
            if self.get_by_email(normalized_email) is not None:
                raise UserAlreadyExistsException() from exc
            raise
        except Exception:
            self.db.rollback()
            raise

    def get_user_memberships(self, user_id: uuid.UUID) -> list[tuple[Organization, Membership]]:
        """Return all organization memberships for a user ordered deterministically."""
        stmt = (
            select(Organization, Membership)
            .join(Membership, Membership.organization_id == Organization.id)
            .where(Membership.user_id == user_id)
            .order_by(Organization.created_at.asc(), Organization.id.asc())
        )
        return list(self.db.execute(stmt).all())

    def authenticate_user(self, email: str, password: str) -> User:
        """Authenticate user credentials against argon2id hash and verify active account.

        Raises:
            InvalidCredentialsException (HTTP 401): If user is not found or password fails.
            InactiveAccountException (HTTP 403): If user exists and password matches but inactive.
        """
        if (
            not isinstance(email, str)
            or not email.strip()
            or not isinstance(password, str)
            or not password.strip()
        ):
            raise InvalidCredentialsException()

        normalized_email = email.lower().strip()
        user = self.get_by_email(normalized_email)

        if user is None:
            raise InvalidCredentialsException()

        if not verify_password(password, user.hashed_password):
            raise InvalidCredentialsException()

        if not user.is_active:
            raise InactiveAccountException()

        return user


class RefreshTokenService:
    """Service managing stateful refresh tokens with rotation and reuse detection."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def issue_token(
        self,
        user_id: uuid.UUID,
        *,
        family_id: uuid.UUID | None = None,
        ip_address: str | None = None,
        user_agent: str | None = None,
        auto_commit: bool = True,
    ) -> tuple[str, RefreshToken]:
        """Issue and persist a new opaque refresh token (stored hashed as SHA-256)."""
        settings = get_settings()
        raw_token = generate_refresh_token()
        token_hash = hash_refresh_token(raw_token)
        now = datetime.now(UTC)
        expires_at = now + timedelta(days=settings.jwt_refresh_token_expire_days)

        record = RefreshToken(
            user_id=user_id,
            family_id=family_id or uuid.uuid4(),
            token_hash=token_hash,
            expires_at=expires_at,
            created_ip=(ip_address or None)[:45] if ip_address else None,
            user_agent=(user_agent or None)[:512] if user_agent else None,
        )
        self.db.add(record)
        if auto_commit:
            self.db.commit()
            self.db.refresh(record)
        else:
            self.db.flush()
        return raw_token, record

    def _revoke_family(self, family_id: uuid.UUID, now: datetime) -> int:
        stmt = (
            update(RefreshToken)
            .where(
                RefreshToken.family_id == family_id,
                RefreshToken.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        result = self.db.execute(stmt)
        return int(result.rowcount or 0)

    def rotate_token(
        self,
        raw_token: str | None,
        *,
        ip_address: str | None = None,
        user_agent: str | None = None,
    ) -> tuple[User, str, RefreshToken]:
        """Validate, rotate a refresh token, and detect token reuse across a family."""
        if not raw_token or not isinstance(raw_token, str) or not raw_token.strip():
            raise InvalidTokenException(
                message="Jeton de renouvellement absent ou invalide.",
                code="INVALID_TOKEN",
            )

        token_hash = hash_refresh_token(raw_token)
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        bind = self.db.get_bind()
        if bind is not None and bind.dialect.name == "postgresql":
            stmt = stmt.with_for_update()

        token_row = self.db.scalars(stmt).first()
        if token_row is None:
            raise InvalidTokenException(
                message="Jeton de renouvellement invalide ou expiré.",
                code="INVALID_TOKEN",
            )

        now = datetime.now(UTC)
        if _ensure_utc(token_row.expires_at) <= now:
            raise InvalidTokenException(
                message="Session expirée. Veuillez vous reconnecter.",
                code="INVALID_TOKEN",
            )

        if token_row.revoked_at is not None:
            revoked_at = _ensure_utc(token_row.revoked_at)
            within_grace = (
                token_row.replaced_by_id is not None
                and (now - revoked_at) <= timedelta(seconds=REFRESH_REUSE_GRACE_SECONDS)
            )
            if not within_grace:
                revoked_count = self._revoke_family(token_row.family_id, now)
                AuditService(self.db).record(
                    action="AUTH_REFRESH_REUSE_DETECTED",
                    actor_id=token_row.user_id,
                    case_id=None,
                    target_type="User",
                    target_id=token_row.user_id,
                    details={
                        "family_id": str(token_row.family_id),
                        "revoked_count": revoked_count,
                        "ip": ip_address,
                    },
                )
                self.db.commit()
                logger.warning(
                    "Refresh token reuse detected for user=%s family=%s; revoked %d tokens",
                    token_row.user_id,
                    token_row.family_id,
                    revoked_count,
                )
            raise InvalidTokenException(
                message="Session expirée ou révoquée. Veuillez vous reconnecter.",
                code="INVALID_TOKEN",
            )

        user = self.db.get(User, token_row.user_id)
        if user is None:
            self._revoke_family(token_row.family_id, now)
            self.db.commit()
            raise InvalidTokenException(
                message="Jeton de renouvellement invalide ou expiré.",
                code="INVALID_TOKEN",
            )

        if not user.is_active:
            self._revoke_family(token_row.family_id, now)
            self.db.commit()
            raise InactiveAccountException()

        token_row.revoked_at = now
        raw_next, next_row = self.issue_token(
            user.id,
            family_id=token_row.family_id,
            ip_address=ip_address,
            user_agent=user_agent,
            auto_commit=False,
        )
        token_row.replaced_by_id = next_row.id

        AuditService(self.db).record(
            action="AUTH_REFRESH",
            actor_id=user.id,
            case_id=None,
            target_type="User",
            target_id=user.id,
            details={"family_id": str(token_row.family_id), "ip": ip_address},
        )
        self.db.commit()
        self.db.refresh(next_row)
        return user, raw_next, next_row

    def revoke_token(self, raw_token: str | None) -> uuid.UUID | None:
        """Revoke a single refresh token (used on explicit logout). Returns user_id if found."""
        if not raw_token or not isinstance(raw_token, str) or not raw_token.strip():
            return None

        token_hash = hash_refresh_token(raw_token)
        token_row = self.db.scalars(
            select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        ).first()
        if token_row is None:
            return None

        if token_row.revoked_at is None:
            token_row.revoked_at = datetime.now(UTC)
            self.db.flush()
        return token_row.user_id

    def revoke_all_user_tokens(self, user_id: uuid.UUID) -> int:
        """Revoke all active refresh tokens belonging to a user."""
        now = datetime.now(UTC)
        stmt = (
            update(RefreshToken)
            .where(
                RefreshToken.user_id == user_id,
                RefreshToken.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        result = self.db.execute(stmt)
        return int(result.rowcount or 0)


def create_user(db: Session, user_create: UserCreate, auto_commit: bool = True) -> User:
    """Helper function to create a new user."""
    return UserService(db).create_user(user_create, auto_commit=auto_commit)


def get_user_by_email(db: Session, email: str) -> User | None:
    """Helper function to fetch a user by email."""
    return UserService(db).get_by_email(email)


def get_user_by_id(db: Session, user_id: uuid.UUID) -> User | None:
    """Helper function to fetch a user by id."""
    return UserService(db).get_by_id(user_id)


def authenticate_user(db: Session, email: str, password: str) -> User:
    """Helper function to authenticate a user."""
    return UserService(db).authenticate_user(email=email, password=password)
