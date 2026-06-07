from sqlalchemy import (
    Column,
    String,
    Boolean,
    DateTime,
    func,
)
from app.core.database import Base
from app.models.base import PortableJSON


class StripeEvent(Base):
    """StripeEvent model for tracking Stripe webhooks."""

    __tablename__ = "stripe_events"

    id = Column(String(255), primary_key=True)  # Stripe event ID
    event_type = Column(String(100), nullable=False)
    payload = Column(PortableJSON, nullable=False)
    processed = Column(Boolean, default=False)
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
