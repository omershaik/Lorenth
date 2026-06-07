from datetime import datetime
from uuid import uuid4
from sqlalchemy import (
    Column,
    String,
    DateTime,
    UUID,
    Index,
)
from app.core.database import Base
from app.models.base import UUIDMixin, PortableJSON


class DataSourceCache(Base, UUIDMixin):
    """DataSourceCache model for caching external data source responses."""

    __tablename__ = "data_source_cache"

    source_name = Column(String(50), nullable=False)
    query_hash = Column(String(64), nullable=False)
    query_params = Column(PortableJSON, nullable=True)
    response_data = Column(PortableJSON, nullable=True)
    fetched_at = Column(DateTime(timezone=True), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)

    # Indexes
    __table_args__ = (
        Index("idx_source_hash", "source_name", "query_hash"),
    )
