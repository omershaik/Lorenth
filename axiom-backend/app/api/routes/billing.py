"""
Billing and Stripe integration endpoints.
"""
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timedelta
import stripe
import json
import logging

from app.core.config import settings
from app.core.database import get_db, get_redis
from app.core.tier_limits import TIER_LIMITS
from app.api.dependencies import get_current_user
from app.models import User, StripeEvent
from pydantic import BaseModel

logger = logging.getLogger(__name__)

# Configure Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY


# ============================================================================
# Schemas
# ============================================================================

class CheckoutRequest(BaseModel):
    tier: str = "starter"  # starter, professional, enterprise
    interval: str = "monthly"  # monthly, yearly


class CheckoutResponse(BaseModel):
    url: str


class UsageResponse(BaseModel):
    tier: str
    period: str  # ISO 8601 month (YYYY-MM)
    reports_used: int
    reports_limit: int
    reports_remaining: int
    refinements_used: int
    refinements_limit: int | None  # None for unlimited
    upgrade_url: str | None


# ============================================================================
# Router
# ============================================================================

router = APIRouter(prefix="/billing", tags=["Billing"])


# ============================================================================
# Helpers
# ============================================================================

def get_stripe_price_id(tier: str, interval: str) -> str:
    """Map tier and interval to Stripe price ID from settings."""
    price_map = {
        ("starter", "monthly"): settings.STRIPE_PRICE_STARTER_MONTHLY,
        ("starter", "yearly"): settings.STRIPE_PRICE_STARTER_YEARLY,
        ("professional", "monthly"): settings.STRIPE_PRICE_PROFESSIONAL_MONTHLY,
        ("professional", "yearly"): settings.STRIPE_PRICE_PROFESSIONAL_YEARLY,
        ("enterprise", "monthly"): settings.STRIPE_PRICE_ENTERPRISE_MONTHLY,
        ("enterprise", "yearly"): settings.STRIPE_PRICE_ENTERPRISE_YEARLY,
    }

    key = (tier, interval)
    if key not in price_map:
        raise ValueError(f"Invalid tier/interval combination: {key}")

    return price_map[key]


# ============================================================================
# Endpoints
# ============================================================================

@router.post("/checkout", response_model=CheckoutResponse)
async def create_checkout_session(
    request: CheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Create a Stripe Checkout Session for plan upgrade.
    """
    try:
        price_id = get_stripe_price_id(request.tier, request.interval)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    try:
        checkout_session = stripe.checkout.Session.create(
            payment_method_types=["card"],
            mode="subscription",
            customer_email=current_user.email,
            line_items=[
                {
                    "price": price_id,
                    "quantity": 1,
                }
            ],
            success_url=f"{settings.FRONTEND_URL}/dashboard?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{settings.FRONTEND_URL}/pricing",
            subscription_data={
                "metadata": {
                    "user_id": str(current_user.id),
                    "tier": request.tier,
                }
            },
        )

        return CheckoutResponse(url=checkout_session.url)

    except stripe.error.StripeError as e:
        logger.error(f"Stripe error: {e}")
        raise HTTPException(status_code=500, detail="Billing service error")


@router.post("/webhook")
async def handle_stripe_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Handle Stripe webhook events.

    Handles:
    - checkout.session.completed: upgrade user tier
    - customer.subscription.updated: update tier
    - customer.subscription.deleted: downgrade to free
    - invoice.payment_failed: log warning
    """
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")

    # Check for duplicate events (idempotency)
    stmt = select(StripeEvent).where(StripeEvent.event_id == event["id"])
    result = await db.execute(stmt)
    existing_event = result.scalar_one_or_none()

    if existing_event:
        # Already processed
        return {"status": "duplicate"}

    # Store event
    stripe_event = StripeEvent(
        event_id=event["id"],
        event_type=event["type"],
        event_data=event["data"],
        created_at=datetime.utcfromtimestamp(event["created"]),
    )
    db.add(stripe_event)
    await db.commit()

    # Handle specific event types
    if event["type"] == "checkout.session.completed":
        await _handle_checkout_completed(event["data"]["object"], db)

    elif event["type"] == "customer.subscription.updated":
        await _handle_subscription_updated(event["data"]["object"], db)

    elif event["type"] == "customer.subscription.deleted":
        await _handle_subscription_deleted(event["data"]["object"], db)

    elif event["type"] == "invoice.payment_failed":
        await _handle_payment_failed(event["data"]["object"], db)

    return {"status": "received"}


async def _handle_checkout_completed(session: dict, db: AsyncSession):
    """Handle successful checkout completion."""
    customer_email = session.get("customer_email")
    metadata = session.get("subscription_data", {}).get("metadata", {})
    user_id = metadata.get("user_id")
    tier = metadata.get("tier")

    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if user:
        user.tier = tier
        user.stripe_customer_id = session.get("customer")
        user.subscription_status = "active"
        await db.commit()
        logger.info(f"User {user_id} upgraded to {tier}")


async def _handle_subscription_updated(subscription: dict, db: AsyncSession):
    """Handle subscription updates."""
    customer_id = subscription.get("customer")
    stmt = select(User).where(User.stripe_customer_id == customer_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if user:
        items = subscription.get("items", {}).get("data", [])
        if items:
            # Get tier from metadata
            metadata = subscription.get("metadata", {})
            tier = metadata.get("tier", user.tier)
            user.tier = tier
            user.subscription_status = subscription.get("status", "active")
            await db.commit()
            logger.info(f"User {user.id} subscription updated to {tier}")


async def _handle_subscription_deleted(subscription: dict, db: AsyncSession):
    """Handle subscription cancellation."""
    customer_id = subscription.get("customer")
    stmt = select(User).where(User.stripe_customer_id == customer_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if user:
        user.tier = "free"
        user.subscription_status = "cancelled"
        await db.commit()
        logger.info(f"User {user.id} downgraded to free")


async def _handle_payment_failed(invoice: dict, db: AsyncSession):
    """Handle failed payment."""
    customer_id = invoice.get("customer")
    logger.warning(f"Payment failed for customer {customer_id}")
    # Future: send email notification


@router.get("/usage", response_model=UsageResponse)
async def get_usage(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis_client = Depends(get_redis),
):
    """
    Get current usage vs limits for the current billing period.
    """
    from datetime import date

    tier_limits = TIER_LIMITS.get(current_user.tier, {})

    # Current month for usage tracking
    today = date.today()
    period = f"{today.year}-{today.month:02d}"
    usage_key = f"usage:{current_user.id}:{period}"

    reports_used = int(await redis_client.get(usage_key) or 0)
    reports_limit = tier_limits.get("reports_per_month", 0)
    reports_remaining = max(0, reports_limit - reports_used)

    # Refinement tracking (per-report, but aggregate for this endpoint)
    refinements_used = 0  # Could aggregate from redis keys
    refinements_limit = tier_limits.get("refinements_per_report")

    upgrade_url = None
    if current_user.tier == "free" and reports_used >= reports_limit:
        upgrade_url = f"{settings.FRONTEND_URL}/pricing"

    return UsageResponse(
        tier=current_user.tier,
        period=period,
        reports_used=reports_used,
        reports_limit=reports_limit,
        reports_remaining=reports_remaining,
        refinements_used=refinements_used,
        refinements_limit=refinements_limit,
        upgrade_url=upgrade_url,
    )
