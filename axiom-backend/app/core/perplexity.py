"""
Perplexity Search API client for real-time grounding of Lorenth research reports.

Perplexity's Sonar model family searches the live internet and returns answers with
citations. We use it in Pass 2 (Enrich) to inject current facts, prices, news,
and data into the synthesis context — replacing stale training-data knowledge.

Model selection (configured via PERPLEXITY_MODEL in .env):
  sonar              — lightweight, fast, cost-efficient
  sonar-pro          — deeper context, 2x search results, 200k context (DEFAULT)
  sonar-reasoning-pro — CoT reasoning + web search, best for analytical questions
  sonar-deep-research — autonomous multi-step research (slowest, most thorough)

Key parameters used:
  web_search_options.search_context_size: "high" — retrieves more grounding docs
  max_tokens: 1500 — richer per-query answers (was 512)
  return_citations: True — inline source URLs (citation tokens are free)
  temperature: 0.1 — factual, low-variance responses

API: https://api.perplexity.ai (OpenAI-compatible)
Docs: https://docs.perplexity.ai
"""

import asyncio
import json
import logging
import re
from datetime import datetime, timezone
from typing import Optional

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


# ────────────────────────────────────────────────────────────────────────────
# Search result dataclass
# ────────────────────────────────────────────────────────────────────────────

class SearchResult:
    """A single grounded search result with content and citations."""

    def __init__(
        self,
        query: str,
        content: str,
        citations: list[dict],
        model: str,
        retrieved_at: str,
    ):
        self.query = query
        self.content = content          # Perplexity's answer (prose + facts)
        self.citations = citations      # [{"url": ..., "title": ..., "date": ...}]
        self.model = model
        self.retrieved_at = retrieved_at

    def to_dict(self) -> dict:
        return {
            "query": self.query,
            "content": self.content,
            "citations": self.citations,
            "model": self.model,
            "retrieved_at": self.retrieved_at,
            "source": "perplexity_search",
        }

    def format_for_prompt(self) -> str:
        """Format this result as a context block for the synthesis prompt."""
        citation_lines = ""
        # No cap — citations are free on the Perplexity API; include all of them
        for i, c in enumerate(self.citations, 1):
            title = c.get("title", "Untitled")
            url   = c.get("url", "")
            date  = c.get("date", "")
            date_str = f" ({date})" if date else ""
            citation_lines += f"  [{i}] {title}{date_str} — {url}\n"

        return (
            f"SEARCH QUERY: {self.query}\n"
            f"RETRIEVED: {self.retrieved_at}\n"
            f"ANSWER:\n{self.content}\n"
            + (f"CITATIONS:\n{citation_lines}" if citation_lines else "")
        )


# ────────────────────────────────────────────────────────────────────────────
# Query generator
# ────────────────────────────────────────────────────────────────────────────

def generate_search_queries(framing_output: dict, prompt: str, report_type: str) -> list[str]:
    """
    Derive targeted search queries from the framing output.

    Generates up to PERPLEXITY_MAX_QUERIES queries designed to surface
    current prices, earnings, news, and market data that Claude's training
    data cannot reliably provide.
    """
    current_year = datetime.now(timezone.utc).year
    central_question = framing_output.get("central_question", prompt)
    sub_questions    = framing_output.get("sub_questions", [])
    data_types       = framing_output.get("data_types_needed", [])

    queries: list[str] = []

    # 1. Primary query: central research question scoped to current year
    queries.append(f"{central_question} {current_year}")

    # 2. Sub-questions that reference data, metrics, prices, or news
    data_keywords = {
        "price", "stock", "share", "market", "earnings", "revenue",
        "growth", "forecast", "analyst", "valuation", "pe ratio",
        "gdp", "inflation", "interest rate", "report", "results",
        "launch", "acquisition", "deal", "partnership", "regulation",
        "news", "latest", "current", "recent", "today", "q1", "q2",
        "q3", "q4", "quarterly", "annual", "fy", "fiscal",
    }
    for sq in sub_questions[:4]:
        sq_lower = sq.lower()
        if any(kw in sq_lower for kw in data_keywords):
            queries.append(f"{sq} {current_year}")

    # 3. Report-type-specific queries
    type_queries = {
        "market": [
            f"{prompt} market size revenue {current_year}",
            f"{prompt} industry trends outlook {current_year}",
        ],
        "competitive": [
            f"{prompt} competitive landscape market share {current_year}",
            f"{prompt} competitor funding valuation {current_year}",
        ],
        "due_diligence": [
            f"{prompt} financials revenue earnings {current_year}",
            f"{prompt} recent news developments {current_year}",
        ],
        "financial": [
            f"{prompt} stock price analyst target {current_year}",
            f"{prompt} earnings results guidance {current_year}",
            f"{prompt} latest financial performance {current_year}",
        ],
        "policy": [
            f"{prompt} regulatory update legislation {current_year}",
            f"{prompt} government policy announcement {current_year}",
        ],
        "technical": [
            f"{prompt} latest technology development {current_year}",
            f"{prompt} product launch release {current_year}",
        ],
    }
    for rtype, tqs in type_queries.items():
        if rtype in report_type.lower():
            queries.extend(tqs)
            break

    # 4. Always include a "latest news" query for the primary subject
    # Extract the core subject (first 4-6 words of the prompt)
    words = prompt.split()[:6]
    subject = " ".join(words)
    queries.append(f"{subject} latest news {current_year}")

    # Deduplicate while preserving order, cap at PERPLEXITY_MAX_QUERIES
    seen: set[str] = set()
    unique: list[str] = []
    for q in queries:
        q_clean = q.strip()
        if q_clean and q_clean not in seen:
            seen.add(q_clean)
            unique.append(q_clean)

    return unique[: settings.PERPLEXITY_MAX_QUERIES]


# ────────────────────────────────────────────────────────────────────────────
# Perplexity API client
# ────────────────────────────────────────────────────────────────────────────

class PerplexityClient:
    """
    Async client for the Perplexity Search API.

    Uses the Sonar model family which performs real-time web search and returns
    grounded answers with citations. Requests run concurrently via asyncio.gather.

    Key improvements over v1:
    - web_search_options.search_context_size="high": retrieves more grounding docs per query
    - max_tokens=1500: richer, more detailed per-query answers
    - All citations returned (no cap) — citation tokens are free on the API
    - 60s timeout (was 30s) to handle high-context queries
    - Configurable model (sonar-pro default; sonar-reasoning-pro for analytical depth)
    """

    BASE_URL = "https://api.perplexity.ai"

    def __init__(self):
        self.api_key             = settings.PERPLEXITY_API_KEY
        self.model               = settings.PERPLEXITY_MODEL
        self.recency             = settings.PERPLEXITY_RECENCY_FILTER
        self.search_context_size = settings.PERPLEXITY_SEARCH_CONTEXT_SIZE
        self.max_tokens_per_q    = settings.PERPLEXITY_MAX_TOKENS_PER_QUERY
        self._available          = bool(self.api_key)

    @property
    def available(self) -> bool:
        """True if an API key is configured."""
        return self._available

    async def search(self, query: str) -> Optional[SearchResult]:
        """
        Run a single search query and return a SearchResult.

        Returns None on error so that failures are non-fatal for the pipeline.
        """
        if not self.available:
            return None

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type":  "application/json",
        }

        payload = {
            "model":   self.model,
            "messages": [
                {
                    "role":    "system",
                    "content": (
                        "You are a factual research assistant for a professional intelligence platform. "
                        "Provide precise, current information with specific numbers, dates, and figures. "
                        "Always include the most recent data available — prioritise 2025–2026 data. "
                        "For any statistic or metric, state the exact source and date. "
                        "If data is uncertain, give the best available range with source attribution. "
                        "Be thorough — 300–500 words with as many specific facts as you can cite."
                    ),
                },
                {
                    "role":    "user",
                    "content": query,
                },
            ],
            "search_recency_filter": self.recency,
            "return_citations":      True,   # citations are free on the API
            "return_images":         False,
            "max_tokens":            self.max_tokens_per_q,  # 1500 — richer answers
            "temperature":           0.1,    # low temp = factual, low variance
            "web_search_options": {
                "search_context_size": self.search_context_size,  # "high" = more grounding docs
            },
        }

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:  # 60s — handles high-context queries
                response = await client.post(
                    f"{self.BASE_URL}/chat/completions",
                    headers=headers,
                    json=payload,
                )
                response.raise_for_status()
                data = response.json()

            content   = data["choices"][0]["message"]["content"]
            citations = data.get("citations", [])

            # Normalise citations — API returns either list[str] (URLs) or list[dict]
            # No cap: citation tokens are free on the Perplexity API (as of 2025)
            normalised_citations: list[dict] = []
            for c in citations:
                if isinstance(c, str):
                    normalised_citations.append({"url": c, "title": "", "date": ""})
                elif isinstance(c, dict):
                    normalised_citations.append({
                        "url":   c.get("url", ""),
                        "title": c.get("title", ""),
                        "date":  c.get("published_date", c.get("date", "")),
                    })

            retrieved_at = datetime.now(timezone.utc).strftime("%B %d, %Y at %H:%M UTC")

            return SearchResult(
                query        = query,
                content      = content,
                citations    = normalised_citations,
                model        = self.model,
                retrieved_at = retrieved_at,
            )

        except httpx.HTTPStatusError as e:
            logger.warning("Perplexity API HTTP error for query '%s': %s", query, e)
        except httpx.TimeoutException:
            logger.warning("Perplexity API timeout for query '%s'", query)
        except Exception as e:
            logger.warning("Perplexity search failed for query '%s': %s", query, e)

        return None

    async def search_many(self, queries: list[str]) -> list[SearchResult]:
        """
        Run multiple search queries concurrently.

        Returns a list of successful SearchResults (failures are silently dropped).
        """
        if not self.available or not queries:
            return []

        tasks = [self.search(q) for q in queries]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        successful: list[SearchResult] = []
        for r in results:
            if isinstance(r, SearchResult):
                successful.append(r)
            # exceptions and None results are silently dropped

        logger.info(
            "Perplexity: %d/%d queries returned results",
            len(successful), len(queries)
        )
        return successful


# ────────────────────────────────────────────────────────────────────────────
# Module-level singleton
# ────────────────────────────────────────────────────────────────────────────

perplexity_client = PerplexityClient()
