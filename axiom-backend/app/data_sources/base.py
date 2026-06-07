from abc import ABC, abstractmethod
from datetime import datetime
from hashlib import sha256
import json
from pydantic import BaseModel
from typing import Any
import httpx
from tenacity import retry, stop_after_attempt, wait_exponential


class DataPacket(BaseModel):
    source: str
    dataset: str
    indicator: str | None = None
    data: list[dict[str, Any]]
    citation: str
    fetched_at: datetime
    relevance_score: float = 0.0


class BaseDataSource(ABC):
    name: str = ""
    base_url: str = ""
    rate_limit: int = 60  # per minute
    cache_ttl: int = 86400  # 24h

    def hash_params(self, params: dict) -> str:
        normalized = json.dumps(params, sort_keys=True)
        return sha256(normalized.encode()).hexdigest()

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=10))
    async def _http_get(self, url: str, params: dict | None = None, headers: dict | None = None) -> dict | list | str:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(url, params=params, headers=headers)
            response.raise_for_status()
            content_type = response.headers.get("content-type", "")
            if "json" in content_type:
                return response.json()
            return response.text

    @abstractmethod
    async def fetch(self, params: dict) -> dict | list:
        """Fetch raw data from API."""
        pass

    @abstractmethod
    def normalize(self, raw: Any, params: dict) -> DataPacket:
        """Transform raw API response into DataPacket."""
        pass

    def describe(self) -> dict:
        return {"name": self.name, "base_url": self.base_url, "rate_limit": self.rate_limit}

    async def fetch_with_cache(self, params: dict, redis) -> DataPacket:
        key = f"ds:{self.name}:{self.hash_params(params)}"
        cached = await redis.get(key)
        if cached:
            return DataPacket.model_validate_json(cached)
        raw = await self.fetch(params)
        packet = self.normalize(raw, params)
        await redis.setex(key, self.cache_ttl, packet.model_dump_json())
        return packet

    @property
    def keywords(self) -> list[str]:
        """Keywords that map to this source for the registry."""
        return []
