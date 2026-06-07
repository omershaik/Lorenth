from datetime import datetime, date
from typing import Any
import logging
from app.data_sources.base import BaseDataSource, DataPacket


logger = logging.getLogger(__name__)


class DataGovInSource(BaseDataSource):
    name = "data_gov_in"
    base_url = "https://api.data.gov.in/resource"
    rate_limit = 1000  # 1000 req/day
    cache_ttl = 86400  # 24h

    # Resource ID mapping: common dataset names to data.gov.in resource IDs
    RESOURCES = {
        "company_registration": "da_d625b0fc-8c72-4f9d-83bd-92f710b0c36e",
        "companies": "da_d625b0fc-8c72-4f9d-83bd-92f710b0c36e",
        "mca": "da_d625b0fc-8c72-4f9d-83bd-92f710b0c36e",
        "trade_data": "98317e78-45f4-4273-b2f4-f2950efee0c5",
        "trade": "98317e78-45f4-4273-b2f4-f2950efee0c5",
        "imports_exports": "98317e78-45f4-4273-b2f4-f2950efee0c5",
        "agricultural_prices": "9ef84268-d588-465a-a5c0-3b405fda711f",
        "agriculture": "9ef84268-d588-465a-a5c0-3b405fda711f",
        "crop_prices": "9ef84268-d588-465a-a5c0-3b405fda711f",
        "weather_data": "19ef41fc-1e24-4220-a0e8-3f8f78e69e66",
        "weather": "19ef41fc-1e24-4220-a0e8-3f8f78e69e66",
        "rainfall": "19ef41fc-1e24-4220-a0e8-3f8f78e69e66",
        "census_data": "e9f27844-8d89-46bd-acbc-eb0e784e3df8",
        "census": "e9f27844-8d89-46bd-acbc-eb0e784e3df8",
        "population": "e9f27844-8d89-46bd-acbc-eb0e784e3df8",
        "school_data": "cbcbf7d8-1a5f-4997-a4d5-2e700c7b0b7d",
        "schools": "cbcbf7d8-1a5f-4997-a4d5-2e700c7b0b7d",
        "education": "cbcbf7d8-1a5f-4997-a4d5-2e700c7b0b7d",
        "railway_stations": "9c21e6a8-8b65-46b4-8b35-d8b7ef4ac6f1",
        "railway": "9c21e6a8-8b65-46b4-8b35-d8b7ef4ac6f1",
        "transport": "9c21e6a8-8b65-46b4-8b35-d8b7ef4ac6f1",
        "postal_offices": "8ec0daea-923c-4ce3-9e9e-bc8c3ae12e1a",
        "postal": "8ec0daea-923c-4ce3-9e9e-bc8c3ae12e1a",
        "banks": "0d490e15-27b0-4c91-abbc-b59fcd92309f",
        "banking": "0d490e15-27b0-4c91-abbc-b59fcd92309f",
        "healthcare": "4d1e8c54-94ad-4a6c-8ebb-a8e7e8e6cc7a",
        "hospitals": "4d1e8c54-94ad-4a6c-8ebb-a8e7e8e6cc7a",
        "health": "4d1e8c54-94ad-4a6c-8ebb-a8e7e8e6cc7a",
        "startup_data": "f537623d-02b8-4da6-8178-b383b6286d3c",
        "startups": "f537623d-02b8-4da6-8178-b383b6286d3c",
        "gstin": "f534ffad-c206-406a-92c8-bec3a4b4f9db",
        "gst": "f534ffad-c206-406a-92c8-bec3a4b4f9db",
        "infrastructure": "f534ffad-c206-406a-92c8-bec3a4b4f9db",
    }

    @property
    def keywords(self):
        return [
            "india government",
            "india data",
            "company registration",
            "mca",
            "agriculture",
            "trade",
            "census",
            "education",
            "healthcare",
            "railway",
            "banking",
            "startup",
            "gst",
            "gstin",
            "school",
            "hospital",
            "weather",
            "postal",
        ]

    async def fetch(self, params: dict) -> dict:
        api_key = params.get("api_key", "")
        if not api_key:
            raise ValueError("DATA_GOV_IN_API_KEY not provided in params")

        resource_id = params.get("resource_id") or self.RESOURCES.get(
            params.get("dataset", "company_registration"), self.RESOURCES["company_registration"]
        )

        limit = params.get("limit", 100)
        offset = params.get("offset", 0)

        url = f"{self.base_url}/{resource_id}"
        query = {
            "api-key": api_key,
            "format": "json",
            "limit": limit,
            "offset": offset,
        }

        # Add any additional filters from params
        if params.get("filters"):
            for filter_key, filter_value in params["filters"].items():
                query[filter_key] = filter_value

        try:
            result = await self._http_get(url, params=query)
            return {
                "raw": result,
                "resource_id": resource_id,
                "dataset": params.get("dataset", "government_data"),
            }
        except Exception as e:
            logger.error(f"data.gov.in fetch failed for resource {resource_id}: {str(e)}")
            raise

    def normalize(self, raw: Any, params: dict) -> DataPacket:
        data_points = []
        api_response = raw.get("raw", {})
        resource_id = raw.get("resource_id", "")
        dataset = raw.get("dataset", "government_data")

        # Handle data.gov.in API response format
        records = api_response.get("records", [])

        for record in records:
            try:
                if isinstance(record, dict):
                    # Convert record to a flat data point
                    data_point = {}
                    for key, value in record.items():
                        if value is not None:
                            data_point[key] = str(value)
                    if data_point:
                        data_points.append(data_point)
            except Exception as e:
                logger.debug(f"Skipping malformed data.gov.in record: {record}, error: {e}")
                continue

        return DataPacket(
            source="data_gov_in",
            dataset=dataset,
            indicator=resource_id,
            data=data_points,
            citation=f"India Government Open Data Portal (data.gov.in), {resource_id}, accessed {datetime.now().strftime('%Y-%m-%d')}",
            fetched_at=datetime.now(),
        )

    async def fetch_with_cache(self, params: dict, redis) -> DataPacket:
        """Override to implement daily rate limit tracking."""
        # Track daily requests
        today = date.today().isoformat()
        daily_key = f"ds:data_gov_in:daily:{today}"

        daily_count = await redis.get(daily_key)
        current_count = int(daily_count) if daily_count else 0

        if current_count >= self.rate_limit:
            logger.warning(f"data.gov.in daily rate limit ({self.rate_limit}) exceeded")
            # Return empty packet gracefully
            return DataPacket(
                source="data_gov_in",
                dataset=params.get("dataset", "government_data"),
                indicator=params.get("resource_id", ""),
                data=[],
                citation="data.gov.in daily rate limit exceeded",
                fetched_at=datetime.now(),
            )

        # Proceed with fetch
        try:
            key = f"ds:{self.name}:{self.hash_params(params)}"
            cached = await redis.get(key)
            if cached:
                return DataPacket.model_validate_json(cached)

            raw = await self.fetch(params)
            packet = self.normalize(raw, params)
            await redis.setex(key, self.cache_ttl, packet.model_dump_json())

            # Increment daily counter with TTL
            await redis.incr(daily_key)
            await redis.expire(daily_key, 86400)

            return packet
        except Exception as e:
            logger.error(f"data.gov.in fetch_with_cache failed: {str(e)}")
            raise
