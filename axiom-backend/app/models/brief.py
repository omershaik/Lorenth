from uuid import uuid4
from sqlalchemy import (
    Column,
    String,
    Integer,
    DateTime,
    UUID,
    ForeignKey,
    Text,
    func,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, PortableJSON


class Brief(Base, UUIDMixin):
    """Brief model for research briefs."""

    __tablename__ = "briefs"

    report_id = Column(UUID(as_uuid=True), ForeignKey("reports.id"), nullable=False)
    workspace_id = Column(UUID(as_uuid=True), ForeignKey("workspaces.id"), nullable=True)
    title = Column(String(500), nullable=False)
    practice_area = Column(String(100), nullable=True)
    central_question = Column(Text, nullable=False)
    sub_questions = Column(PortableJSON, nullable=True)
    framework = Column(String(100), nullable=True)
    findings = Column(PortableJSON, nullable=True)
    tags = Column(PortableJSON, nullable=True)
    fork_count = Column(Integer, default=0)
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relationships
    report = relationship(
        "Report",
        back_populates="brief",
        foreign_keys=[report_id],
    )
    workspace = relationship(
        "Workspace",
        back_populates="briefs",
        foreign_keys=[workspace_id],
    )
