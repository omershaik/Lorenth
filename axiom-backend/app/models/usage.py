from uuid import uuid4
from sqlalchemy import (
    Column,
    String,
    Integer,
    UUID,
    ForeignKey,
    UniqueConstraint,
    BigInteger,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import UUIDMixin


class Usage(Base, UUIDMixin):
    """Usage model for tracking user consumption."""

    __tablename__ = "usage_tracking"

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    period = Column(String(7), nullable=False)  # Format: YYYY-MM
    report_count = Column(Integer, default=0)
    refinement_count = Column(Integer, default=0)
    tokens_consumed = Column(BigInteger, default=0)

    # Constraints
    __table_args__ = (
        UniqueConstraint("user_id", "period", name="unique_user_period"),
    )

    # Relationships
    user = relationship(
        "User",
        foreign_keys=[user_id],
    )
