"""
ExportTemplate model — stores branded PPTX/DOCX/PDF templates uploaded by admins.

Each record is one version of a template for a given format + workspace.
The active version is the one where `is_active = True`.
When a new template is uploaded, the previous active version is deactivated
(is_active → False) and the new one becomes active.
"""
from sqlalchemy import (
    Column,
    String,
    Boolean,
    Integer,
    Text,
    UUID,
    ForeignKey,
    CheckConstraint,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ExportTemplate(Base, UUIDMixin, TimestampMixin):
    """Versioned branded template for report exports."""

    __tablename__ = "export_templates"

    # Which workspace this template belongs to
    workspace_id = Column(
        UUID(as_uuid=True),
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Who uploaded this version
    uploaded_by_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id"),
        nullable=False,
    )

    # Template format: pptx | docx | pdf
    format = Column(String(10), nullable=False)

    # Version number within this workspace+format combo (1, 2, 3…)
    version_number = Column(Integer, nullable=False, default=1)

    # Human-readable change note / description
    change_note = Column(Text, nullable=True)

    # Storage path on disk (or future S3 key)
    file_path = Column(String(1000), nullable=True)  # null for pdf (settings-based)
    original_filename = Column(String(500), nullable=True)
    file_size_bytes = Column(Integer, nullable=True)

    # For PDF format: JSON blob of cover/page/typography settings
    pdf_settings = Column(Text, nullable=True)  # JSON string

    # Is this the currently active (live) version?
    is_active = Column(Boolean, default=False, nullable=False)

    # Constraints
    __table_args__ = (
        CheckConstraint(
            "format IN ('pptx', 'docx', 'pdf')",
            name="valid_template_format",
        ),
    )

    # Relationships
    workspace = relationship("Workspace", foreign_keys=[workspace_id])
    uploaded_by = relationship("User", foreign_keys=[uploaded_by_id])
