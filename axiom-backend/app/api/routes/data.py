"""
Data source proxy endpoints for accessing normalized datasets.
"""
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
import json
import logging

from app.api.dependencies import get_current_user
from app.core.database import get_db, get_redis
from app.models import User, DataSourceCache
from app.data_sources.registry import SourceRegistry
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)

# Cache TTL in seconds
CACHE_TTL = 3600  # 1 hour


# ============================================================================
# Router
# ============================================================================

router = APIRouter(prefix="/data", tags=["Data Sources"])


# ============================================================================
# Endpoints
# ============================================================================

@router.get("/{source}/{dataset}")
async def proxy_data_source(
    source: str,
    dataset: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    redis_client = Depends(get_redis),
    **kwargs,
):
    """
    Proxy endpoint for accessing data from various sources.

    Supported sources:
    - world_bank: World Bank Open Data
    - fred: Federal Reserve Economic Data
    - rbi_dbie: Reserve Bank of India DBIE
    - data_gov_in: Data.gov.in (India)
    - mospi: Ministry of Statistics and Programme Implementation

    Query parameters are passed through to the data source.

    Returns normalized DataPacket as JSON.
    Responses are cached in Redis.
    """
    # Validate source
    valid_sources = ["world_bank", "fred", "rbi_dbie", "data_gov_in", "mospi"]
    if source not in valid_sources:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid source. Must be one of: {', '.join(valid_sources)}"
        )

    # Build cache key
    query_params = sorted(kwargs.items())
    query_string = "&".join([f"{k}={v}" for k, v in query_params])
    cache_key = f"data:{source}:{dataset}:{query_string}"

    # Check Redis cache
    cached = redis_client.get(cache_key)
    if cached:
        logger.info(f"Cache hit for {cache_key}")
        return json.loads(cached)

    # Fetch from source
    try:
        registry = SourceRegistry()
        data_source = registry.get_source(source)
        data = data_source.fetch(dataset, **kwargs)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Data source error: {e}")
        raise HTTPException(status_code=502, detail="Data source unavailable")

    # Normalize to DataPacket format
    normalized = {
        "source": source,
        "dataset": dataset,
        "data": data,
        "retrieved_at": datetime.utcnow().isoformat(),
        "cache_expires_at": (datetime.utcnow() + timedelta(seconds=CACHE_TTL)).isoformat(),
    }

    # Cache in Redis
    redis_client.setex(cache_key, CACHE_TTL, json.dumps(normalized))

    # Optionally store in database for audit/analytics
    cache_record = DataSourceCache(
        user_id=current_user.id,
        source=source,
        dataset=dataset,
        query_params=query_string,
        response_data=normalized,
    )
    db.add(cache_record)
    db.commit()

    return normalized
