from datetime import datetime
from typing import Any
import logging
from app.data_sources.base import BaseDataSource, DataPacket


logger = logging.getLogger(__name__)


class FREDSource(BaseDataSource):
    name = "fred"
    base_url = "https://api.stlouisfed.org/fred"
    rate_limit = 120

    # Key series mappings: common name -> FRED series ID
    SERIES = {
        "real_gdp": "GDPC1",
        "gdp": "GDP",
        "nominal_gdp": "GDP",
        "cpi": "CPIAUCSL",
        "inflation": "CPIAUCSL",
        "fed_funds_rate": "FEDFUNDS",
        "unemployment": "UNRATE",
        "unemployment_rate": "UNRATE",
        "treasury_10yr": "DGS10",
        "10yr_yield": "DGS10",
        "mortgage_30yr": "MORTGAGE30US",
        "vehicle_sales": "TOTALSA",
        "consumer_sentiment": "UMCSENT",
        "ism_manufacturing": "MMNRNJ",
        "unemployment_initial_claims": "ICSA",
        "initial_claims": "ICSA",
        "housing_starts": "HOUST",
        "industrial_production": "INDPRO",
        "retail_sales": "RSXFS",
        "pce": "PCE",
        "core_cpi": "CPILFESL",
        "producer_price": "PPPIACO",
        "ppi": "PPPIACO",
        "nonfarm_payroll": "PAYEMS",
        "jobs": "PAYEMS",
        "m2": "M2",
        "m3": "M3",
        "currency": "CURRSL",
        "bank_credit": "TOTBKCR",
        "durable_goods": "DGORDER",
        "jobless_rate": "UNRATE",
        "real_disposable_income": "DSPIC96",
        "capacity_utilization": "TCU",
        "ism_services": "ISMRSL",
        "new_home_sales": "USSTHPI",
        "existing_home_sales": "EXHOSLUSM649S",
        "avg_hourly_earnings": "CES3000000008",
        "weekly_hours": "AWOTMAN",
    }

    @property
    def keywords(self):
        return [
            "us economy",
            "federal reserve",
            "interest rates",
            "inflation",
            "unemployment",
            "treasury",
            "mortgage",
            "consumer",
            "gdp",
            "fed funds",
            "cpi",
            "employment",
            "housing",
            "manufacturing",
            "retail",
            "income",
        ]

    async def fetch(self, params: dict) -> dict:
        # Get FRED API key from settings (should be injected)
        fred_api_key = params.get("api_key", "")
        if not fred_api_key:
            raise ValueError("FRED_API_KEY not provided in params")

        series_id = params.get("series_id") or self.SERIES.get(
            params.get("dataset", "unemployment"), "UNRATE"
        )
        observations_limit = params.get("limit", 20)

        url = f"{self.base_url}/series/observations"
        query = {
            "series_id": series_id,
            "api_key": fred_api_key,
            "file_type": "json",
            "limit": observations_limit,
            "sort_order": "desc",
        }

        try:
            result = await self._http_get(url, params=query)
            return {
                "raw": result,
                "series_id": series_id,
                "dataset": params.get("dataset", "economic_indicator"),
            }
        except Exception as e:
            logger.error(f"FRED fetch failed for series {series_id}: {str(e)}")
            raise

    def normalize(self, raw: Any, params: dict) -> DataPacket:
        data_points = []
        api_response = raw.get("raw", {})
        series_id = raw.get("series_id", "")
        dataset = raw.get("dataset", "economic_indicator")

        observations = api_response.get("observations", [])

        for obs in observations:
            try:
                if obs.get("value") and obs.get("value") != ".":
                    data_points.append(
                        {
                            "date": obs.get("date", ""),
                            "value": float(obs.get("value")),
                            "series_id": series_id,
                        }
                    )
            except (ValueError, TypeError) as e:
                logger.debug(f"Skipping malformed observation: {obs}, error: {e}")
                continue

        # Sort by date descending (most recent first)
        data_points.sort(key=lambda x: x.get("date", ""), reverse=True)

        series_info = api_response.get("seriess", [{}])[0] if api_response.get("seriess") else {}
        series_title = series_info.get("title", series_id)

        return DataPacket(
            source="fred",
            dataset=dataset,
            indicator=series_id,
            data=data_points,
            citation=f"Federal Reserve Economic Data (FRED), {series_title}, accessed {datetime.now().strftime('%Y-%m-%d')}",
            fetched_at=datetime.now(),
        )
