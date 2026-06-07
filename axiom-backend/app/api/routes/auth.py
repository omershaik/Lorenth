from datetime import timedelta
from typing import Optional
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.models.workspace import Workspace

router = APIRouter(prefix="/auth", tags=["Authentication"])


# Pydantic Schemas
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = None

    class Config:
        json_schema_extra = {
            "example": {
                "email": "user@example.com",
                "password": "securePassword123",
                "name": "John Doe",
            }
        }

    def validate_password(self):
        """Validate password meets minimum requirements."""
        if len(self.password) < 8:
            raise ValueError("Password must be at least 8 characters long")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str

    class Config:
        json_schema_extra = {
            "example": {"email": "user@example.com", "password": "securePassword123"}
        }


class UserResponse(BaseModel):
    id: UUID
    email: str
    name: Optional[str]
    phone: Optional[str]
    phone_verified: bool
    tier: str
    org_id: Optional[UUID] = None
    is_academic: bool
    role: str

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse

    class Config:
        json_schema_extra = {
            "example": {
                "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                "token_type": "bearer",
                "expires_in": 3600,
                "user": {
                    "id": "123e4567-e89b-12d3-a456-426614174000",
                    "email": "user@example.com",
                    "name": "John Doe",
                    "phone": None,
                    "phone_verified": False,
                    "tier": "free",
                    "org_id": None,
                    "is_academic": False,
                    "role": "user",
                },
            }
        }


class OAuthRequest(BaseModel):
    provider: str
    code: str

    class Config:
        json_schema_extra = {
            "example": {"provider": "google", "code": "4/0AX4XfWg..."}
        }


class PhoneSendRequest(BaseModel):
    phone: str

    class Config:
        json_schema_extra = {"example": {"phone": "+14155552671"}}


class PhoneCheckRequest(BaseModel):
    phone: str
    code: str

    class Config:
        json_schema_extra = {"example": {"phone": "+14155552671", "code": "123456"}}


class RefreshRequest(BaseModel):
    refresh_token: str

    class Config:
        json_schema_extra = {
            "example": {"refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."}
        }


# Helper Functions
def _create_token_response(user: User) -> TokenResponse:
    """Create a TokenResponse object for a user."""
    access_token = create_access_token(
        data={"sub": str(user.id), "email": user.email, "tier": user.tier}
    )
    refresh_token = create_refresh_token(
        data={"sub": str(user.id), "email": user.email}
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.JWT_ACCESS_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user),
    )


# Endpoints
@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(request: RegisterRequest, db: AsyncSession = Depends(get_db)):
    """Register a new user account.

    Creates a new user with email/password authentication and auto-creates
    a personal workspace.

    Args:
        request: Registration request with email, password, and optional name
        db: Database session

    Returns:
        TokenResponse with access/refresh tokens and user info

    Raises:
        HTTPException: 400 if password too short, 409 if email already registered
    """
    # Validate password length
    if len(request.password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long",
        )

    # Check if email already registered
    statement = select(User).where(User.email == request.email)
    result = await db.execute(statement)
    existing_user = result.scalar_one_or_none()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    # Create new user
    password_hash = hash_password(request.password)
    user = User(
        email=request.email,
        password_hash=password_hash,
        name=request.name or request.email.split("@")[0],
        tier="free",
        phone=None,
        phone_verified=False,
        oauth_provider=None,
        oauth_id=None,
        org_id=None,
        stripe_customer_id=None,
        is_academic=False,
        role="analyst",
    )
    db.add(user)
    await db.flush()  # Flush to get the user.id

    # Auto-create personal workspace
    workspace = Workspace(
        name=f"{user.name}'s Workspace",
        owner_id=user.id,
        is_personal=True,
    )
    db.add(workspace)
    await db.commit()
    await db.refresh(user)

    return _create_token_response(user)


@router.post("/token", response_model=TokenResponse)
async def login(request: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Login with email and password.

    Authenticates user credentials and returns access/refresh tokens.

    Args:
        request: Login request with email and password
        db: Database session

    Returns:
        TokenResponse with access/refresh tokens and user info

    Raises:
        HTTPException: 401 if email not found or password incorrect
    """
    # Find user by email
    statement = select(User).where(User.email == request.email)
    result = await db.execute(statement)
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Verify password
    if not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return _create_token_response(user)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(request: RefreshRequest, db: AsyncSession = Depends(get_db)):
    """Refresh access token using a refresh token.

    Issues a new access token and refresh token from a valid refresh token.

    Args:
        request: RefreshRequest with refresh_token
        db: Database session

    Returns:
        TokenResponse with new access/refresh tokens and user info

    Raises:
        HTTPException: 401 if refresh token invalid or expired
    """
    try:
        payload = decode_token(request.refresh_token)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id: str | None = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Query user from database
    statement = select(User).where(User.id == user_id)
    result = await db.execute(statement)
    user = result.scalar_one_or_none()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return _create_token_response(user)


@router.post("/google", response_model=TokenResponse)
async def google_oauth(request: OAuthRequest, db: AsyncSession = Depends(get_db)):
    """OAuth login/registration via Google.

    Exchanges Google authorization code for user tokens. Creates user
    account if not exists.

    Args:
        request: OAuthRequest with provider="google" and authorization code
        db: Database session

    Returns:
        TokenResponse with access/refresh tokens and user info

    Raises:
        HTTPException: 400 if code invalid, 500 if Google API fails
    """
    if request.provider != "google":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported OAuth provider",
        )

    try:
        # Exchange authorization code for tokens
        token_response = httpx.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": request.code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            },
            timeout=10.0,
        )
        token_response.raise_for_status()
        token_data = token_response.json()

        # Get user info from Google
        access_token = token_data.get("access_token")
        user_info_response = httpx.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=10.0,
        )
        user_info_response.raise_for_status()
        user_info = user_info_response.json()

        google_id = user_info.get("id")
        email = user_info.get("email")
        name = user_info.get("name", email.split("@")[0])

        # Check if user exists by oauth_id
        statement = select(User).where(
            (User.oauth_provider == "google") & (User.oauth_id == google_id)
        )
        result = await db.execute(statement)
        user = result.scalar_one_or_none()

        # If user doesn't exist, create new one
        if not user:
            # Check if email is already used
            email_statement = select(User).where(User.email == email)
            email_result = await db.execute(email_statement)
            existing_email = email_result.scalar_one_or_none()

            if existing_email:
                # Link Google OAuth to existing account if email matches
                existing_email.oauth_provider = "google"
                existing_email.oauth_id = google_id
                user = existing_email
                await db.commit()
            else:
                # Create new user
                user = User(
                    email=email,
                    password_hash=None,
                    name=name,
                    tier="free",
                    phone=None,
                    phone_verified=False,
                    oauth_provider="google",
                    oauth_id=google_id,
                    org_id=None,
                    stripe_customer_id=None,
                    is_academic=False,
                    role="analyst",
                )
                db.add(user)
                await db.flush()

                # Auto-create personal workspace
                workspace = Workspace(
                    name=f"{user.name}'s Workspace",
                    org_id=user.id,
                    is_personal=True,
                )
                db.add(workspace)
                await db.commit()
                await db.refresh(user)

        return _create_token_response(user)

    except httpx.HTTPError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to validate Google authorization code",
        ) from e
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="OAuth authentication failed",
        ) from e


@router.post("/verify-phone/send", status_code=status.HTTP_200_OK)
async def send_phone_verification(
    request: PhoneSendRequest, user: User = Depends(get_current_user)
):
    """Send OTP code to user's phone for verification.

    Uses Twilio Verify service to send one-time password. Falls back to
    mock success if Twilio not configured (for development).

    Args:
        request: PhoneSendRequest with phone number in E.164 format
        user: Current authenticated user

    Returns:
        JSON with status and message

    Raises:
        HTTPException: 400 if phone format invalid, 500 if SMS sending fails
    """
    phone = request.phone

    # Validate E.164 format
    if not (phone.startswith("+") and len(phone) >= 10 and phone[1:].isdigit()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid phone number format. Use E.164 format (e.g., +14155552671)",
        )

    try:
        # Check if Twilio is configured
        if not settings.TWILIO_VERIFY_SID:
            # Development/mock mode
            return {"status": "pending", "message": "Mock OTP sent (development mode)"}

        # Send OTP via Twilio Verify
        from twilio.rest import Client

        client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
        verification = client.verify.v2.services(
            settings.TWILIO_VERIFY_SID
        ).verifications.create(to=phone, channel="sms")

        return {"status": verification.status, "message": "OTP sent to phone"}

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to send verification code",
        ) from e


@router.post("/verify-phone/check", response_model=UserResponse)
async def check_phone_verification(
    request: PhoneCheckRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Verify OTP code and mark phone as verified.

    Validates the OTP code received by user and updates their phone
    verification status.

    Args:
        request: PhoneCheckRequest with phone number and OTP code
        db: Database session
        user: Current authenticated user

    Returns:
        Updated UserResponse with verified status

    Raises:
        HTTPException: 400 if code invalid, 409 if phone already registered
    """
    phone = request.phone
    code = request.code

    try:
        # Check if Twilio is configured
        if settings.TWILIO_VERIFY_SID:
            # Verify code with Twilio
            from twilio.rest import Client

            client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
            verification_check = client.verify.v2.services(
                settings.TWILIO_VERIFY_SID
            ).verification_checks.create(to=phone, code=code)

            if verification_check.status != "approved":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid or expired verification code",
                )
        # else: In development mode (no Twilio), accept any code

        # Check if another user already has this phone
        statement = select(User).where(User.phone == phone)
        result = await db.execute(statement)
        existing_user = result.scalar_one_or_none()

        if existing_user and existing_user.id != user.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This phone number is already registered",
            )

        # Update user's phone and verified status
        user.phone = phone
        user.phone_verified = True
        db.add(user)
        await db.commit()
        await db.refresh(user)

        return UserResponse.model_validate(user)

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Phone verification failed",
        ) from e


@router.get("/me", response_model=UserResponse)
async def get_current_user_profile(user: User = Depends(get_current_user)):
    """Get current authenticated user's profile.

    Returns the profile information of the currently authenticated user.

    Args:
        user: Current authenticated user (from JWT token)

    Returns:
        UserResponse with current user's information
    """
    return UserResponse.model_validate(user)


# ─── Update Profile ───


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None


@router.patch("/me", response_model=UserResponse)
async def update_profile(
    body: UpdateProfileRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update current user's profile."""
    if body.name is not None:
        user.name = body.name
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return UserResponse.model_validate(user)


# ─── Delete Account ───


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete current user's account and all associated data."""
    await db.delete(user)
    await db.commit()
    return None
