import os
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    create_async_engine,
    async_sessionmaker,
)
from sqlalchemy.orm import declarative_base
from app.core.config import settings

# ============================================================================
# Database Engine Setup
# ============================================================================

db_url = settings.DATABASE_URL

# Auto-detect: if asyncpg isn't available or we're in dev, fall back to SQLite
_use_sqlite = False
try:
    import asyncpg  # noqa: F401
except ImportError:
    _use_sqlite = True

if os.environ.get("USE_SQLITE", "").lower() in ("1", "true", "yes"):
    _use_sqlite = True

if _use_sqlite:
    _db_path = "/tmp/lorenth_dev.db"
    db_url = f"sqlite+aiosqlite:///{_db_path}"
    engine = create_async_engine(
        db_url,
        echo=settings.DATABASE_ECHO,
        future=True,
        connect_args={"check_same_thread": False},
    )
else:
    engine = create_async_engine(
        db_url,
        echo=settings.DATABASE_ECHO,
        future=True,
        pool_size=20,
        max_overflow=10,
    )

# Create async sessionmaker
async_session_maker = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)

# Declarative base for models
Base = declarative_base()


async def get_db():
    """Get async database session."""
    async with async_session_maker() as session:
        try:
            yield session
        finally:
            await session.close()


# ============================================================================
# Redis / In-Memory Fallback
# ============================================================================

class InMemoryRedis:
    """Minimal in-memory Redis substitute for development without Redis server."""

    def __init__(self):
        self._store = {}
        self._expiry = {}

    async def get(self, key):
        return self._store.get(key)

    async def set(self, key, value, ex=None):
        self._store[key] = str(value)

    async def incr(self, key):
        val = int(self._store.get(key, 0)) + 1
        self._store[key] = str(val)
        return val

    async def expire(self, key, seconds):
        self._expiry[key] = seconds

    async def delete(self, key):
        self._store.pop(key, None)

    async def exists(self, key):
        return 1 if key in self._store else 0

    async def close(self):
        pass


_redis_instance = None


async def get_redis():
    """Get Redis connection, falling back to in-memory store if Redis is unavailable."""
    global _redis_instance
    if _redis_instance is not None:
        return _redis_instance

    try:
        import redis.asyncio as aioredis
        r = aioredis.from_url(
            settings.REDIS_URL,
            encoding="utf8",
            decode_responses=True,
        )
        # Test connection
        await r.ping()
        _redis_instance = r
        return _redis_instance
    except Exception:
        # Fall back to in-memory Redis substitute
        _redis_instance = InMemoryRedis()
        return _redis_instance


async def init_db():
    """Initialize database by creating all tables. For development only."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def close_db():
    """Close database engine."""
    await engine.dispose()
