import asyncio
import logging
from typing import Any
from app.data_sources.base import DataPacket
from app.data_sources.global_.world_bank import WorldBankSource
from app.data_sources.global_.fred import FREDSource
from app.data_sources.india.rbi import RBISource
from app.data_sources.india.data_gov_in import DataGovInSource
from app.data_sources.india.mospi import MOSPISource


logger = logging.getLogger(__name__)


class SourceRegistry:
    """
    Registry that maps keywords to data sources and orchestrates parallel enrichment.
    """

    def __init__(self):
        self.sources = [
            WorldBankSource(),
            FREDSource(),
            RBISource(),
            DataGovInSource(),
            MOSPISource(),
        ]
        self._keyword_map = self._build_keyword_map()

    def _build_keyword_map(self) -> dict[str, list]:
        """Build a mapping from keywords to their source objects."""
        kmap = {}
        for source in self.sources:
            for kw in source.keywords:
                kmap.setdefault(kw, []).append(source)
        return kmap

    def match_sources(self, sub_questions: list[dict]) -> list[tuple[Any, dict]]:
        """
        Match sub-questions to relevant data sources.
        Returns [(source, params)] tuples for each match.
        """
        matches = []
        matched_sources_per_question = {}

        for idx, sq in enumerate(sub_questions):
            question = sq.get("question", "") if isinstance(sq, dict) else str(sq)
            question_lower = question.lower()

            matched_sources = set()

            # Search for keyword matches
            for keyword, sources in self._keyword_map.items():
                if keyword in question_lower:
                    for s in sources:
                        source_name = s.name
                        if source_name not in matched_sources:
                            matched_sources.add(source_name)
                            # Build params from question context
                            params = self._extract_params(question_lower, s)
                            params["question_index"] = idx
                            matches.append((s, params))

            matched_sources_per_question[idx] = matched_sources

        logger.debug(
            f"SourceRegistry.match_sources: Matched {len(matches)} source-param pairs for {len(sub_questions)} questions"
        )
        return matches

    def _extract_params(self, question: str, source) -> dict:
        """Extract query parameters from question text for a given source."""
        params = {"query": question}

        # Country detection
        country_keywords = {
            "india": "india",
            "us": "us",
            "usa": "usa",
            "china": "china",
            "uk": "uk",
            "united kingdom": "uk",
            "germany": "germany",
            "japan": "japan",
            "brazil": "brazil",
            "france": "france",
            "canada": "canada",
            "australia": "australia",
            "singapore": "singapore",
            "south africa": "south africa",
            "south korea": "south korea",
            "mexico": "mexico",
            "indonesia": "indonesia",
            "russia": "russia",
            "saudi arabia": "saudi arabia",
            "uae": "uae",
            "united arab emirates": "uae",
            "italy": "italy",
            "spain": "spain",
            "nigeria": "nigeria",
        }

        for country_name, country_code in country_keywords.items():
            if country_name in question:
                params["country"] = country_code
                break

        # Dataset detection
        dataset_keywords = [
            "gdp",
            "inflation",
            "population",
            "unemployment",
            "trade",
            "exports",
            "imports",
            "fdi",
            "poverty",
            "literacy",
            "life expectancy",
            "gni",
            "repo rate",
            "crr",
            "bank credit",
            "forex",
            "money supply",
            "wpi",
            "cpi",
            "manufacturing",
            "retail",
            "employment",
            "interest rates",
            "treasury",
            "mortgage",
            "housing",
            "education",
            "healthcare",
            "iip",
            "industrial production",
            "gva",
            "agriculture",
        ]

        for dataset in dataset_keywords:
            if dataset in question:
                params["dataset"] = dataset
                break

        # Time period detection (for year/days)
        import re

        year_match = re.search(r"(\d{4})", question)
        if year_match:
            params["year"] = int(year_match.group(1))

        # Limit detection
        limit_match = re.search(r"last\s+(\d+)\s+(year|month|quarter|week|day)s?", question)
        if limit_match:
            count = int(limit_match.group(1))
            unit = limit_match.group(2)
            if unit == "year":
                params["years"] = count
            elif unit == "month":
                params["months"] = count
            elif unit == "quarter":
                params["quarters"] = count

        return params

    async def enrich(self, framing_output: dict, redis) -> list[DataPacket]:
        """
        Run parallel data enrichment from framing output.
        Fetches and normalizes data from matched sources.
        """
        sub_questions = framing_output.get("sub_questions", [])
        if not sub_questions:
            logger.warning("SourceRegistry.enrich: No sub_questions in framing_output")
            return []

        matches = self.match_sources(sub_questions)
        if not matches:
            logger.warning(f"SourceRegistry.enrich: No source matches for {len(sub_questions)} questions")
            return []

        logger.info(f"SourceRegistry.enrich: Fetching from {len(matches)} source-param pairs")

        # Parallel fetch with cache
        tasks = [source.fetch_with_cache(params, redis) for source, params in matches]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        packets = []
        for result in results:
            if isinstance(result, DataPacket):
                packets.append(result)
            elif isinstance(result, Exception):
                logger.warning(f"SourceRegistry.enrich: Source failed with exception: {result}")

        logger.info(f"SourceRegistry.enrich: Collected {len(packets)} data packets")

        # Score by relevance
        for packet in packets:
            score = 0
            question_matches = 0

            for sq in sub_questions:
                q = sq.get("question", "") if isinstance(sq, dict) else str(sq)
                q_lower = q.lower()

                if packet.source in q_lower or packet.dataset in q_lower:
                    score += 1
                    question_matches += 1

                # Bonus for exact dataset match
                if packet.dataset and packet.dataset in q_lower:
                    score += 0.5

            # Normalize to 0-1
            packet.relevance_score = min(score / max(len(sub_questions), 1), 1.0)
            logger.debug(
                f"SourceRegistry.enrich: {packet.source}:{packet.dataset} scored {packet.relevance_score:.2f}"
            )

        # Sort by relevance (highest first)
        packets.sort(key=lambda p: p.relevance_score, reverse=True)

        # Return top 10 most relevant
        result = packets[:10]
        logger.info(f"SourceRegistry.enrich: Returning {len(result)} top packets")
        return result

    def describe(self) -> dict:
        """Get description of all registered sources."""
        return {
            "sources": [source.describe() for source in self.sources],
            "keywords": {kw: [s.name for s in sources] for kw, sources in self._keyword_map.items()},
            "total_keywords": len(self._keyword_map),
            "total_sources": len(self.sources),
        }
