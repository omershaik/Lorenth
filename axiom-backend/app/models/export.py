from datetime import datetime
from uuid import uuid4
from sqlalchemy import (
    Column,
    String,
    Boolean,
    Integer,
    DateTime,
    UUID,
    ForeignKey,
    CheckConstraint,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Export(Base, UUIDMixin, TimestampMixin):
    """Export model for tracking report exports."""

    __tablename__ = "exports"

    report_id = Column(UUID(as_uuid=True), ForeignKey("reports.id"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    export_type = Column(String(10), nullable=False)
    file_path = Column(String(1000), nullable=False)
    file_size = Column(Integer, nullable=True)
    watermarked = Column(Boolean, default=False)

    # Constraints
    __table_args__ = (
        CheckConstraint(
            "export_type IN ('pdf', 'pptx', 'docx', 'markdown')",
            name="valid_export_format",
        ),
    )

    # Relationships
    report = relationship(
        "Report",
        back_populates="exports",
        foreign_keys=[report_id],
    )
    user = relationship(
        "User",
        foreign_keys=[user_id],
    )
