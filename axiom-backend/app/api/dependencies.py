from typing import Callable
from uuid import UUID
import uuid

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db, get_redis
from app.core.security import decode_token
from app.core.tier_limits import get_tier_limit
from app.models.user import User
from fastapi.security import OAuth2PasswordBearer

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/auth/token", auto_error=False)

# ─── DEV BYPASS ───────────────────────────────────────────────────────────────
# Bypasses all auth and returns a synthetic enterprise user.
# Flip to False before deploying to production.
DEV_BYPASS = True

_DEV_USER_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")

def _make_dev_user() -> User:
    """Return a synthetic enterprise-tier user for dev/testing."""
    u = User.__new__(User)
    u.id            = _DEV_USER_ID
    u.email         = "omer@axiom.dev"
    u.name          = "Omer (Dev)"
    u.tier          = "enterprise"
    u.role          = "admin"
    u.is_active     = True
    u.is_verified   = True
    u.hashed_password = ""
    # Optional fields that routes may access
    u.organization_id = None
    u.stripe_customer_id = None
    u.reports_this_month = 0
    return u
# ─────────────────────────────────────────────────────────────────────────────


async def get_current_user(
    token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)
) -> User:
    """Get the current authenticated user from JWT token.

    Args:
        token: JWT access token from Authorization header
        db: Database session

    Returns:
        User object from database

    Raises:
        HTTPException: 401 if token is invalid, expired, or user not found
    """
    if DEV_BYPASS:
        return _make_dev_user()

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = decode_token(token)
    except ValueError:
        raise credentials_exception

    user_id_str: str | None = payload.get("sub")
    if user_id_str is None:
        raise credentials_exception

    try:
        user_id = UUID(user_id_str)
    except (ValueError, AttributeError):
        raise credentials_exception

    # Query user from database
    statement = select(User).where(User.id == user_id)
    result = await db.execute(statement)
    user = result.scalar_one_or_none()

    if user is None:
        raise credentials_exception

    return user


async def get_optional_user(
    token: str | None = Depends(oauth2_scheme_optional),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    """Get the current user if authenticated, or None for anonymous requests.

    Used for zero-auth endpoints where authentication is optional.
    Returns None instead of raising 401 when no token is provided.
    """
    if DEV_BYPASS:
        return _make_dev_user()

    if not token:
        return None

    try:
        payload = decode_token(token)
    except ValueError:
        return None

    user_id_str: str | None = payload.get("sub")
    if user_id_str is None:
        return None

    try:
        user_id = UUID(user_id_str)
    except (ValueError, AttributeError):
        return None

    statement = select(User).where(User.id == user_id)
    result = await db.execute(statement)
    return result.scalar_one_or_none()


def require_tier(*allowed_tiers: str) -> Callable:
    """Dependency factory to enforce tier restrictions.

    Args:
        allowed_tiers: Tuple of allowed tier strings (e.g., "professional", "team")

    Returns:
        Async dependency function that checks user tier

    Raises:
        HTTPException: 403 if user's tier is not in allowed_tiers
    """

    async def check_tier(user: User = Depends(get_current_user)) -> User:
        """Check that user's tier is in allowed list."""
        if DEV_BYPASS:
            return user
        if user.tier not in allowed_tiers:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "TIER_REQUIRED",
                    "required": list(allowed_tiers),
                    "current": user.tier,
                    "upgrade_url": f"https://lorenth.ai/upgrade?from={user.tier}",
                },
            )
        return user

    return check_tier


async def check_usage_limit(
    user: User, redis  # noqa: F841
) -> bool:
    """Check if user has exceeded their tier's usage limits.

    Checks the current month's report count against tier limits.

    Args:
        user: User object
        redis: Redis connection

    Returns:
        True if user is within limits, False if exceeded

    Raises:
        Exception: If Redis connection fails
    """
    if DEV_BYPASS:
        return True

    from datetime import datetime

    # Get current year-month for usage tracking
    current_month = datetime.utcnow().strftime("%Y-%m")

    # Build Redis key for monthly report count
    redis_key = f"usage:{user.id}:{current_month}:reports"

    # Get limit for user's tier
    limit = get_tier_limit(user.tier, "reports_per_month")

    # None means unlimited
    if limit is None:
        return True

    # Get current usage from Redis
    current_usage = await redis.get(redis_key)
    current_usage = int(current_usage) if current_usage else 0

    # Check if within limit
    return current_usage < limit
