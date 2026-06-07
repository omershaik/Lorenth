from datetime import datetime
from typing import Any
import logging
from app.data_sources.base import BaseDataSource, DataPacket


logger = logging.getLogger(__name__)


class MOSPISource(BaseDataSource):
    name = "mospi"
    base_url = "https://mospi.nic.in"
    rate_limit = 60
    cache_ttl = 2592000  # 30 days (data updates infrequently)

    # Hardcoded fallback data for Phase 1
    # Source: Ministry of Statistics and Programme Implementation
    FALLBACK_GDP_DATA = [
        {"quarter": "Q3 FY2024", "value": 8.4, "unit": "% YoY growth", "year": 2024, "season": "Q3"},
        {"quarter": "Q2 FY2024", "value": 6.7, "unit": "% YoY growth", "year": 2024, "season": "Q2"},
        {"quarter": "Q1 FY2024", "value": 6.7, "unit": "% YoY growth", "year": 2024, "season": "Q1"},
        {"quarter": "Q4 FY2023", "value": 8.2, "unit": "% YoY growth", "year": 2024, "season": "Q4"},
        {"quarter": "Q3 FY2023", "value": 7.6, "unit": "% YoY growth", "year": 2023, "season": "Q3"},
        {"quarter": "Q2 FY2023", "value": 6.3, "unit": "% YoY growth", "year": 2023, "season": "Q2"},
        {"quarter": "Q1 FY2023", "value": 13.1, "unit": "% YoY growth", "year": 2023, "season": "Q1"},
        {"quarter": "Q4 FY2022", "value": 4.8, "unit": "% YoY growth", "year": 2023, "season": "Q4"},
        {"quarter": "Q3 FY2022", "value": 8.2, "unit": "% YoY growth", "year": 2022, "season": "Q3"},
        {"quarter": "Q2 FY2022", "value": 8.9, "unit": "% YoY growth", "year": 2022, "season": "Q2"},
    ]

    FALLBACK_IIP_DATA = [
        {"month": "Jan 2024", "value": 4.5, "unit": "% YoY growth", "year": 2024, "month_num": 1},
        {"month": "Dec 2023", "value": 3.8, "unit": "% YoY growth", "year": 2023, "month_num": 12},
        {"month": "Nov 2023", "value": 2.1, "unit": "% YoY growth", "year": 2023, "month_num": 11},
        {"month": "Oct 2023", "value": 3.7, "unit": "% YoY growth", "year": 2023, "month_num": 10},
        {"month": "Sep 2023", "value": 2.0, "unit": "% YoY growth", "year": 2023, "month_num": 9},
        {"month": "Aug 2023", "value": 4.2, "unit": "% YoY growth", "year": 2023, "month_num": 8},
        {"month": "Jul 2023", "value": 1.7, "unit": "% YoY growth", "year": 2023, "month_num": 7},
        {"month": "Jun 2023", "value": 4.3, "unit": "% YoY growth", "year": 2023, "month_num": 6},
        {"month": "May 2023", "value": 4.9, "unit": "% YoY growth", "year": 2023, "month_num": 5},
        {"month": "Apr 2023", "value": 6.1, "unit": "% YoY growth", "year": 2023, "month_num": 4},
    ]

    FALLBACK_GVA_DATA = [
        {
            "sector": "Agriculture",
            "value": 18.8,
            "unit": "% of GVA",
            "year": 2023,
            "growth": 0.9,
        },
        {
            "sector": "Industry",
            "value": 25.2,
            "unit": "% of GVA",
            "year": 2023,
            "growth": 6.8,
        },
        {
            "sector": "Services",
            "value": 56.0,
            "unit": "% of GVA",
            "year": 2023,
            "growth": 8.2,
        },
        {
            "sector": "Agriculture",
            "value": 18.5,
            "unit": "% of GVA",
            "year": 2022,
            "growth": 3.6,
        },
        {
            "sector": "Industry",
            "value": 26.0,
            "unit": "% of GVA",
            "year": 2022,
            "growth": 4.2,
        },
        {
            "sector": "Services",
            "value": 55.5,
            "unit": "% of GVA",
            "year": 2022,
            "growth": 8.7,
        },
    ]

    @property
    def keywords(self):
        return [
            "gdp india",
            "iip",
            "industrial production",
            "gva",
            "national accounts",
            "mospi",
            "ministry of statistics",
            "economic growth",
            "manufacturing",
            "sectoral",
        ]

    async def fetch(self, params: dict) -> dict:
        """
        Fetch data from MOSPI. Since this is a download-based source (CSV/Excel),
        Phase 1 returns hardcoded fallback data. Future phases will implement
        auto-download from MOSPI website.
        """
        dataset = params.get("dataset", "gdp")

        if dataset == "gdp":
            fallback = self.FALLBACK_GDP_DATA
        elif dataset == "iip":
            fallback = self.FALLBACK_IIP_DATA
        elif dataset == "gva":
            fallback = self.FALLBACK_GVA_DATA
        else:
            fallback = self.FALLBACK_GDP_DATA

        logger.info(f"MOSPI Phase 1: returning fallback data for {dataset}")

        return {
            "raw": fallback,
            "dataset": dataset,
            "source_type": "fallback",
        }

    def normalize(self, raw: Any, params: dict) -> DataPacket:
        api_response = raw.get("raw", [])
        dataset = raw.get("dataset", "gdp")
        source_type = raw.get("source_type", "fallback")

        data_points = []

        if isinstance(api_response, list):
            for item in api_response:
                if isinstance(item, dict):
                    data_points.append(item)

        return DataPacket(
            source="mospi",
            dataset=dataset,
            indicator=f"MOSPI_{dataset.upper()}",
            data=data_points,
            citation=f"Ministry of Statistics and Programme Implementation (MOSPI), {dataset.upper()}, Phase 1 fallback data, accessed {datetime.now().strftime('%Y-%m-%d')}",
            fetched_at=datetime.now(),
        )

    async def _download_csv(self, url: str, output_path: str) -> bool:
        """
        Stub for future CSV auto-download functionality.
        Will be implemented in Phase 2 to:
        1. Download CSV/Excel from MOSPI website
        2. Parse and cache locally
        3. Serve from cache
        """
        logger.info(f"MOSPI CSV download stub called: {url} -> {output_path}")
        return False

    def _parse_excel(self, filepath: str, sheet_name: str) -> list[dict]:
        """
        Stub for future Excel parsing.
        Will use pandas/openpyxl in Phase 2.
        """
        logger.info(f"MOSPI Excel parse stub called: {filepath}, sheet: {sheet_name}")
        return []
