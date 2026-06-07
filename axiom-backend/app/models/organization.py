from datetime import datetime
from uuid import uuid4
from sqlalchemy import (
    Column,
    String,
    Integer,
    DateTime,
    UUID,
    CheckConstraint,
    Index,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Organization(Base, UUIDMixin, TimestampMixin):
    """Organization model for team collaboration."""

    __tablename__ = "organizations"

    name = Column(String(255), nullable=False)
    slug = Column(String(100), unique=True, nullable=False)
    tier = Column(String(20), nullable=False)
    stripe_customer_id = Column(String(255), nullable=True)
    stripe_subscription_id = Column(String(255), nullable=True)
    seat_limit = Column(Integer, nullable=False, default=5)

    # Constraints
    __table_args__ = (
        CheckConstraint(
            "tier IN ('free', 'starter', 'professional', 'team', 'studio', 'enterprise')",
            name="valid_org_tier",
        ),
        Index("idx_org_slug", "slug"),
    )

    # Relationships
    members = relationship(
        "User",
        back_populates="organization",
        foreign_keys="User.org_id",
    )
    workspaces = relationship(
        "Workspace",
        back_populates="organization",
        foreign_keys="Workspace.org_id",
    )
