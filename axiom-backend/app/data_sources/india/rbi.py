from datetime import datetime
from typing import Any
import json
import logging
from bs4 import BeautifulSoup
from app.data_sources.base import BaseDataSource, DataPacket


logger = logging.getLogger(__name__)


class RBISource(BaseDataSource):
    name = "rbi"
    base_url = "https://dbie.rbi.org.in"
    rate_limit = 60
    cache_ttl = 86400  # 24h with stale-while-revalidate fallback

    # Series mapping: common names to RBI API paths/codes
    SERIES_MAP = {
        "repo_rate": "REPO",
        "reverse_repo": "REVREPO",
        "crr": "CRR",
        "cash_reserve_ratio": "CRR",
        "bank_rate": "BKRATE",
        "slr": "SLR",
        "statuary_liquidity_ratio": "SLR",
        "bank_credit_growth": "BCGROWTH",
        "credit_growth": "BCGROWTH",
        "forex_reserves": "FXRES",
        "foreign_exchange_reserves": "FXRES",
        "wpi": "WPI",
        "wholesale_price_index": "WPI",
        "cpi": "CPI",
        "consumer_price_index": "CPI",
        "m1": "M1",
        "m2": "M2",
        "m3": "M3",
        "m4": "M4",
        "money_supply": "M3",
        "npl": "NPL",
        "non_performing_loans": "NPL",
        "npl_ratio": "NPLRATIO",
        "capital_adequacy": "CAR",
        "crar": "CRAR",
        "advances": "ADV",
        "deposits": "DEP",
        "gold_reserves": "GOLDRES",
        "current_account": "CA",
        "capital_account": "KA",
        "balance_of_payments": "BOP",
        "external_debt": "EXTDEBT",
        "base_effect": "BASEEFF",
        "gsec_yield": "GSECY",
        "tbill_yield": "TBILLY",
        "call_rate": "CALLRATE",
        "overnight_rate": "OVERNITE",
        "yield_curve": "YIELDCURVE",
        "repo_corridor": "REPOCORR",
    }

    @property
    def keywords(self):
        return [
            "rbi",
            "repo rate",
            "crr",
            "bank credit",
            "forex reserves",
            "money supply",
            "indian banking",
            "monetary policy",
            "wpi",
            "cpi india",
            "npl",
            "deposits",
            "advance",
            "balance of payments",
            "rupee",
            "gsec",
        ]

    async def fetch(self, params: dict) -> dict:
        series_code = params.get("series_code") or self.SERIES_MAP.get(
            params.get("dataset", "repo_rate"), "REPO"
        )

        # Try primary endpoint first
        url = f"{self.base_url}/api/v1/series/{series_code}"

        try:
            result = await self._http_get(url)
            return {
                "raw": result,
                "series_code": series_code,
                "dataset": params.get("dataset", "monetary_policy"),
                "source_type": "json",
            }
        except Exception as e:
            logger.warning(f"RBI JSON API failed for {series_code}: {str(e)}")
            # Fallback to HTML endpoint if JSON fails
            try:
                html_url = f"{self.base_url}/scripts/DataManager.aspx?series={series_code}"
                html_result = await self._http_get(html_url)
                return {
                    "raw": html_result,
                    "series_code": series_code,
                    "dataset": params.get("dataset", "monetary_policy"),
                    "source_type": "html",
                }
            except Exception as html_err:
                logger.error(f"RBI both endpoints failed for {series_code}: {str(html_err)}")
                # Return empty gracefully instead of raising
                return {
                    "raw": {"data": []},
                    "series_code": series_code,
                    "dataset": params.get("dataset", "monetary_policy"),
                    "source_type": "empty",
                }

    def normalize(self, raw: Any, params: dict) -> DataPacket:
        data_points = []
        series_code = raw.get("series_code", "")
        dataset = raw.get("dataset", "monetary_policy")
        source_type = raw.get("source_type", "json")
        api_response = raw.get("raw", {})

        if source_type == "json":
            # Parse JSON response
            if isinstance(api_response, dict):
                observations = api_response.get("data", api_response.get("values", []))
                if observations:
                    for obs in observations:
                        try:
                            if isinstance(obs, dict):
                                date = obs.get("date") or obs.get("period")
                                value = obs.get("value") or obs.get("val")
                                if date and value:
                                    data_points.append(
                                        {
                                            "date": str(date),
                                            "value": float(value),
                                            "series_code": series_code,
                                        }
                                    )
                        except (ValueError, TypeError) as e:
                            logger.debug(f"Skipping malformed RBI observation: {obs}, error: {e}")
                            continue
            elif isinstance(api_response, list):
                # Sometimes RBI returns array directly
                for obs in api_response:
                    try:
                        if isinstance(obs, dict):
                            date = obs.get("date") or obs.get("period")
                            value = obs.get("value") or obs.get("val")
                            if date and value:
                                data_points.append(
                                    {
                                        "date": str(date),
                                        "value": float(value),
                                        "series_code": series_code,
                                    }
                                )
                    except (ValueError, TypeError) as e:
                        logger.debug(f"Skipping malformed RBI observation: {obs}, error: {e}")
                        continue

        elif source_type == "html":
            # Parse HTML table response
            try:
                soup = BeautifulSoup(api_response, "html.parser")
                table = soup.find("table")
                if table:
                    rows = table.find_all("tr")
                    for row in rows[1:]:  # Skip header
                        cells = row.find_all(["td", "th"])
                        if len(cells) >= 2:
                            try:
                                date = cells[0].get_text(strip=True)
                                value = cells[1].get_text(strip=True)
                                if date and value:
                                    data_points.append(
                                        {
                                            "date": date,
                                            "value": float(value),
                                            "series_code": series_code,
                                        }
                                    )
                            except (ValueError, TypeError):
                                continue
            except Exception as e:
                logger.warning(f"Failed to parse RBI HTML response: {str(e)}")

        # Sort by date descending
        data_points.sort(key=lambda x: x.get("date", ""), reverse=True)

        return DataPacket(
            source="rbi",
            dataset=dataset,
            indicator=series_code,
            data=data_points,
            citation=f"Reserve Bank of India - DBIE, {series_code}, accessed {datetime.now().strftime('%Y-%m-%d')}",
            fetched_at=datetime.now(),
        )

    async def fetch_with_cache(self, params: dict, redis) -> DataPacket:
        """Override to implement stale-while-revalidate pattern."""
        key = f"ds:{self.name}:{self.hash_params(params)}"
        cached = await redis.get(key)

        try:
            # Try fresh fetch
            raw = await self.fetch(params)
            packet = self.normalize(raw, params)
            await redis.setex(key, self.cache_ttl, packet.model_dump_json())
            return packet
        except Exception as e:
            logger.warning(f"RBI fetch failed, attempting stale cache: {str(e)}")
            # Serve stale cache if available
            if cached:
                try:
                    return DataPacket.model_validate_json(cached)
                except Exception:
                    pass
            # Return empty packet gracefully
            return DataPacket(
                source="rbi",
                dataset=params.get("dataset", "monetary_policy"),
                indicator=params.get("series_code", "REPO"),
                data=[],
                citation="RBI data temporarily unavailable",
                fetched_at=datetime.now(),
            )
