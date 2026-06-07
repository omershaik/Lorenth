from datetime import datetime
from uuid import uuid4
from sqlalchemy import (
    Column,
    String,
    Boolean,
    DateTime,
    UUID,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Workspace(Base, UUIDMixin, TimestampMixin):
    """Workspace model for organizing reports and briefs."""

    __tablename__ = "workspaces"

    org_id = Column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=True)
    owner_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    name = Column(String(255), nullable=False)
    practice_area = Column(String(100), nullable=True)
    is_personal = Column(Boolean, default=False)

    # Relationships
    organization = relationship(
        "Organization",
        back_populates="workspaces",
        foreign_keys=[org_id],
    )
    owner = relationship(
        "User",
        back_populates="workspaces",
        foreign_keys=[owner_id],
    )
    reports = relationship(
        "Report",
        back_populates="workspace",
        foreign_keys="Report.workspace_id",
    )
    briefs = relationship(
        "Brief",
        back_populates="workspace",
        foreign_keys="Brief.workspace_id",
    )
