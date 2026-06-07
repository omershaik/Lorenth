from datetime import datetime
from uuid import uuid4
from sqlalchemy import (
    Column,
    String,
    Integer,
    DateTime,
    UUID,
    ForeignKey,
    Text,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from sqlalchemy import func
from app.models.base import UUIDMixin


class ReportVersion(Base, UUIDMixin):
    """ReportVersion model for tracking report iterations."""

    __tablename__ = "report_versions"

    report_id = Column(
        UUID(as_uuid=True),
        ForeignKey("reports.id", ondelete="CASCADE"),
        nullable=False,
    )
    version_number = Column(Integer, nullable=False)
    content_snapshot = Column(Text, nullable=False)
    instruction = Column(Text, nullable=True)
    label = Column(String(255), nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relationships
    report = relationship(
        "Report",
        back_populates="versions",
        foreign_keys=[report_id],
    )
    creator = relationship(
        "User",
        foreign_keys=[created_by],
    )
