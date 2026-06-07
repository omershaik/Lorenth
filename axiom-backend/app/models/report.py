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
    CheckConstraint,
    JSON,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin, PortableJSON


class Report(Base, UUIDMixin, TimestampMixin):
    """Report model for research reports."""

    __tablename__ = "reports"

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    workspace_id = Column(UUID(as_uuid=True), ForeignKey("workspaces.id"), nullable=True)
    title = Column(String(500), nullable=True)
    subtitle = Column(String(500), nullable=True)
    report_type = Column(String(30), nullable=False)
    output_format = Column(String(30), nullable=False)
    prompt = Column(Text, nullable=False)
    framing_output = Column(PortableJSON, nullable=True)
    enriched_context = Column(PortableJSON, nullable=True)
    content = Column(Text, nullable=True)
    quality_flags = Column(PortableJSON, nullable=True)
    status = Column(String(20), nullable=False, default="pending")
    version = Column(Integer, default=1)
    word_count = Column(Integer, nullable=True)
    model_used = Column(String(50), nullable=True)
    tokens_in = Column(Integer, nullable=True)
    tokens_out = Column(Integer, nullable=True)
    file_slug = Column(String(100), nullable=True)

    # Constraints
    __table_args__ = (
        CheckConstraint(
            "report_type IN ('market_analysis', 'sector_deep_dive', 'due_diligence', 'competitive_intel', 'policy_brief', 'custom')",
            name="valid_report_type",
        ),
        CheckConstraint(
            "output_format IN ('full_report', 'executive_brief', 'board_memo', 'slide_narrative')",
            name="valid_output_format",
        ),
        CheckConstraint(
            "status IN ('pending', 'generating', 'completed', 'failed', 'archived')",
            name="valid_report_status",
        ),
    )

    # Relationships
    user = relationship(
        "User",
        back_populates="reports",
        foreign_keys=[user_id],
    )
    workspace = relationship(
        "Workspace",
        back_populates="reports",
        foreign_keys=[workspace_id],
    )
    versions = relationship(
        "ReportVersion",
        back_populates="report",
        cascade="all, delete-orphan",
        foreign_keys="ReportVersion.report_id",
    )
    brief = relationship(
        "Brief",
        back_populates="report",
        uselist=False,
        foreign_keys="Brief.report_id",
    )
    exports = relationship(
        "Export",
        back_populates="report",
        cascade="all, delete-orphan",
        foreign_keys="Export.report_id",
    )
