from datetime import datetime
from uuid import uuid4
from sqlalchemy import (
    Column,
    String,
    Boolean,
    DateTime,
    UUID,
    ForeignKey,
    CheckConstraint,
    Index,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class User(Base, UUIDMixin, TimestampMixin):
    """User model for the Lorenth platform."""

    __tablename__ = "users"

    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(20), unique=True, nullable=True)
    phone_verified = Column(Boolean, default=False)
    name = Column(String(255), nullable=True)
    password_hash = Column(String(255), nullable=True)
    oauth_provider = Column(String(50), nullable=True)
    oauth_id = Column(String(255), nullable=True)
    tier = Column(String(20), nullable=False, default="free")
    org_id = Column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=True)
    stripe_customer_id = Column(String(255), nullable=True)
    is_academic = Column(Boolean, default=False)
    role = Column(String(20), default="analyst")
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    # Constraints
    __table_args__ = (
        CheckConstraint(
            "tier IN ('free', 'starter', 'professional', 'team', 'studio', 'enterprise')",
            name="valid_user_tier",
        ),
        CheckConstraint(
            "role IN ('admin', 'analyst', 'viewer')",
            name="valid_user_role",
        ),
    )

    # Relationships
    organization = relationship(
        "Organization",
        back_populates="members",
        foreign_keys=[org_id],
    )
    workspaces = relationship(
        "Workspace",
        back_populates="owner",
        foreign_keys="Workspace.owner_id",
    )
    reports = relationship(
        "Report",
        back_populates="user",
        foreign_keys="Report.user_id",
    )
