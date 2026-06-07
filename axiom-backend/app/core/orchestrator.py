"""
4-pass research intelligence generation pipeline.

Orchestrates the end-to-end workflow:
  Pass 1  (Frame):        Define research architecture via Claude
  Pass 1.5 (QueryGen):   LLM-driven Perplexity query generation (replaces rule-based approach)
  Pass 2  (Enrich):       Live web search via Perplexity + optional structured data sources
  Pass 3  (Synthesise):   Generate full report with streaming, grounded in live data
  Pass 4  (Quality Gate): Evaluate report against standards

PASS 1.5 — LLM QUERY GENERATION:
Instead of rule-based keyword matching, Claude generates up to PERPLEXITY_MAX_QUERIES
highly targeted search queries based on the actual research framing — central question,
sub-questions, data types needed, and framework. This dramatically improves the relevance
and depth of live data retrieved. Falls back to rule-based generation if LLM call fails.

PASS 2 always runs Perplexity search if PERPLEXITY_API_KEY is configured.
This ensures every report is grounded in current facts, not training-data
snapshots — critical for financial data, stock prices, earnings, and news.
"""

import asyncio
import json
import logging
from typing import AsyncGenerator

from app.core.claude import claude_client
from app.core.perplexity import perplexity_client, generate_search_queries
from app.core.config import settings
from app.core.prompt_builder import (
    build_framing_prompt,
    build_query_generation_prompt,
    build_synthesis_prompt,
    build_quality_prompt,
    build_refinement_prompt,
)
from app.core.quality_scorer import compute_hybrid_quality_score

logger = logging.getLogger(__name__)


class ReportOrchestrator:
    """
    4-pass research pipeline for Lorenth intelligence reports.

    Workflow:
      1. Frame:     User prompt → Claude defines central question, sub-questions,
                    framework, audience
      2. Enrich:    Framing context → Perplexity live search → grounded data packets
                    (+ optional structured source registry queries if configured)
      3. Synthesise: Framing + live search data → Claude streams full report
      4. Quality:   Report content → Claude evaluates against standards → quality flags

    Pass 2 always runs Perplexity if PERPLEXITY_API_KEY is configured, regardless of
    whether Redis or a source_registry is available. This eliminates the training-data
    staleness problem for time-sensitive research (stock prices, earnings, market data).
    """

    def __init__(self, source_registry=None):
        self.source_registry = source_registry

    async def _generate_llm_queries(
        self,
        framing_output: dict,
        prompt: str,
        report_type: str,
    ) -> list[str]:
        """
        Pass 1.5: Use Claude to generate targeted Perplexity search queries.

        This replaces the rule-based generate_search_queries() with LLM-driven query
        generation that is semantically aligned with the actual research framing.
        Falls back to rule-based generation if the LLM call fails or returns invalid JSON.

        Returns a list of query strings capped at PERPLEXITY_MAX_QUERIES.
        """
        try:
            system, messages = build_query_generation_prompt(
                framing_output=framing_output,
                prompt=prompt,
                report_type=report_type,
                max_queries=settings.PERPLEXITY_MAX_QUERIES,
            )
            result = await claude_client.generate(system, messages, max_tokens=1000)
            raw    = result["content"].strip()

            # Strip any accidental markdown code fences
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
                raw = raw.strip()

            queries = json.loads(raw)

            if isinstance(queries, list) and queries:
                # Sanitise: ensure all items are strings, deduplicate, cap at MAX_QUERIES
                clean: list[str] = []
                seen: set[str]   = set()
                for q in queries:
                    q_str = str(q).strip()
                    if q_str and q_str not in seen:
                        seen.add(q_str)
                        clean.append(q_str)
                    if len(clean) >= settings.PERPLEXITY_MAX_QUERIES:
                        break

                logger.info(
                    "Pass 1.5 (LLM queries): generated %d queries for report type '%s'",
                    len(clean), report_type,
                )
                return clean

        except Exception as e:
            logger.warning(
                "Pass 1.5 LLM query generation failed (%s) — falling back to rule-based", e
            )

        # Fallback: rule-based query generation
        fallback = generate_search_queries(framing_output, prompt, report_type)
        logger.info("Pass 1.5 (rule-based fallback): generated %d queries", len(fallback))
        return fallback

    async def generate_report(
        self,
        prompt: str,
        report_type: str,
        output_format: str,
        redis=None,
    ) -> AsyncGenerator[dict, None]:
        """
        Main entry point. Generate a complete research report.

        Yields SSE-compatible events as the pipeline progresses.

        Args:
            prompt:        User's research question or brief
            report_type:   Category (e.g., "market_analysis", "financial")
            output_format: Desired format (e.g., "markdown", "html")
            redis:         Optional Redis client (used only for structured source caching)

        Yields:
            {"event": "status",  "data": {"phase": str, "message": str}}
            {"event": "delta",   "data": {"content": str}}
            {"event": "quality", "data": {...}}
            {"event": "complete","data": {"framing_output": dict, "enriched_context": list,
                                          "content": str, "quality_flags": dict,
                                          "tokens_in": int, "tokens_out": int,
                                          "search_queries_run": int}}
        """
        total_tokens_in  = 0
        total_tokens_out = 0

        # ────────────────────────────────────────────────────────────────────
        # PASS 1: FRAME
        # Translate user prompt into research architecture.
        # ────────────────────────────────────────────────────────────────────

        yield {
            "event": "status",
            "data": {"phase": "framing", "message": "Defining research architecture..."},
        }

        system, messages = build_framing_prompt(prompt, report_type, output_format)
        framing_result   = await claude_client.generate(system, messages, max_tokens=2000)
        total_tokens_in  += framing_result["tokens_in"]
        total_tokens_out += framing_result["tokens_out"]

        # Strip accidental markdown code fences before JSON parsing
        # (Claude sometimes wraps JSON in ```json ... ``` even when not asked to)
        _framing_raw = framing_result["content"].strip()
        if _framing_raw.startswith("```"):
            _framing_raw = _framing_raw.split("```")[1]
            if _framing_raw.startswith("json"):
                _framing_raw = _framing_raw[4:]
            _framing_raw = _framing_raw.strip()

        try:
            framing_output = json.loads(_framing_raw)
        except json.JSONDecodeError as e:
            logger.warning("Framing JSON parse failed (%s) — using fallback framing", e)
            framing_output = {
                "central_question":        prompt,
                "sub_questions":           [],
                "framework":               "general_analysis",
                "audience":                "general",
                "scope":                   {"in_scope": [], "out_of_scope": []},
                "key_definitions":         {},
                "data_types_needed":       [],
                "report_philosophy_notes": "Analysis based on available data.",
            }

        # ────────────────────────────────────────────────────────────────────
        # PASS 2: ENRICH
        # 2a. Perplexity live search (always runs if key is configured)
        # 2b. Structured source registry (only if configured + Redis)
        # ────────────────────────────────────────────────────────────────────

        enriched_data: list[dict] = []

        # ── 2a. Perplexity live search ──────────────────────────────────────
        if perplexity_client.available:
            yield {
                "event": "status",
                "data": {
                    "phase": "enriching",
                    "message": "Generating targeted research queries...",
                },
            }

            # Pass 1.5: LLM-driven query generation (falls back to rule-based if needed)
            if settings.PERPLEXITY_USE_LLM_QUERIES:
                search_queries = await self._generate_llm_queries(framing_output, prompt, report_type)
            else:
                search_queries = generate_search_queries(framing_output, prompt, report_type)

            yield {
                "event": "status",
                "data": {
                    "phase": "enriching",
                    "message": f"Running {len(search_queries)} targeted live searches...",
                },
            }

            search_results = await perplexity_client.search_many(search_queries)

            for result in search_results:
                enriched_data.append({
                    **result.to_dict(),
                    "data_type": "live_search",
                })

            if search_results:
                yield {
                    "event": "status",
                    "data": {
                        "phase": "enriching",
                        "message": (
                            f"Retrieved {len(search_results)} live data sources. "
                            "Grounding report in current information..."
                        ),
                    },
                }
            else:
                yield {
                    "event": "status",
                    "data": {
                        "phase": "enriching",
                        "message": (
                            "Live search returned no results. "
                            "Report will note data limitations."
                        ),
                    },
                }
        else:
            # No Perplexity key — warn loudly in the status stream
            yield {
                "event": "status",
                "data": {
                    "phase": "enriching",
                    "message": (
                        "⚠ No PERPLEXITY_API_KEY configured. Report will be based on "
                        "Claude training data only — live prices and recent events "
                        "may be inaccurate. Add key to .env to enable live grounding."
                    ),
                },
            }

        # ── 2b. Structured source registry (optional, Redis-gated) ──────────
        if self.source_registry and redis:
            yield {
                "event": "status",
                "data": {"phase": "enriching", "message": "Querying structured data sources..."},
            }
            try:
                registry_data = await self.source_registry.enrich(framing_output, redis)
                for item in registry_data:
                    if isinstance(item, dict):
                        enriched_data.append(item)
                    else:
                        try:
                            enriched_data.append(item.model_dump())
                        except AttributeError:
                            pass
            except Exception as e:
                yield {
                    "event": "status",
                    "data": {
                        "phase": "enriching",
                        "message": f"Structured data partial: {str(e)[:80]}",
                    },
                }

        # ────────────────────────────────────────────────────────────────────
        # PASS 3: SYNTHESISE (STREAMING)
        # Generate full report using framing context + live enriched data.
        # ────────────────────────────────────────────────────────────────────

        yield {
            "event": "status",
            "data": {"phase": "generating", "message": "Generating report..."},
        }

        system, messages = build_synthesis_prompt(
            prompt, report_type, output_format, framing_output, enriched_data
        )

        full_content = ""
        async for chunk in claude_client.stream(system, messages):
            if chunk["type"] == "text_delta":
                full_content += chunk["content"]
                yield {"event": "delta", "data": {"content": chunk["content"]}}
            elif chunk["type"] == "usage":
                total_tokens_in  += chunk["tokens_in"]
                total_tokens_out += chunk["tokens_out"]

        # ────────────────────────────────────────────────────────────────────
        # PASS 4: HYBRID QUALITY GATE
        # 3-component scoring: Structural (25%) + Grounding (50%) + Qualitative (25%)
        # Grounding compares report claims against actual Perplexity source content.
        # Qualitative is a restricted Claude pass — analytical quality only, not facts.
        # ────────────────────────────────────────────────────────────────────

        yield {
            "event": "status",
            "data": {"phase": "quality_check", "message": "Running quality assessment..."},
        }

        # Count live search results (needed for both quality gate and complete event)
        live_search_count = sum(
            1 for d in enriched_data if d.get("data_type") == "live_search"
        )

        # Collect all queries that were actually run (for transparency / frontend display)
        executed_queries = [
            d.get("query", "") for d in enriched_data if d.get("data_type") == "live_search"
        ]

        quality_flags = await compute_hybrid_quality_score(
            report_content=full_content,
            enriched_data=enriched_data,
            live_grounded=bool(live_search_count > 0),
        )

        yield {"event": "quality", "data": quality_flags}

        # ────────────────────────────────────────────────────────────────────
        # COMPLETE
        # ────────────────────────────────────────────────────────────────────

        yield {
            "event": "complete",
            "data": {
                "framing_output":      framing_output,
                "enriched_context":    enriched_data,
                "content":             full_content,
                "quality_flags":       quality_flags,
                "tokens_in":           total_tokens_in,
                "tokens_out":          total_tokens_out,
                "search_queries_run":  live_search_count,
                "search_queries_used": executed_queries,
                "live_grounded":       live_search_count > 0,
                # Expose top-level score fields for convenience
                "quality_score":       quality_flags.get("score"),
                "quality_tier":        quality_flags.get("tier"),
            },
        }

    async def refine_report(
        self,
        current_content: str,
        instruction: str,
        report_type: str,
        use_live_search: bool = True,
    ) -> AsyncGenerator[dict, None]:
        """
        Refine an existing report based on feedback or additional instruction.

        If use_live_search is True and Perplexity is configured, fresh search
        data is fetched for the refinement instruction before synthesis.
        """
        yield {
            "event": "status",
            "data": {"phase": "enriching", "message": "Fetching latest data for refinement..."},
        }

        # Run a focused live search on the refinement instruction
        refinement_context: list[dict] = []
        if use_live_search and perplexity_client.available:
            results = await perplexity_client.search_many([
                instruction,
                f"{instruction} latest {__import__('datetime').datetime.now().year}",
            ])
            refinement_context = [r.to_dict() for r in results]

        yield {
            "event": "status",
            "data": {"phase": "generating", "message": "Refining report..."},
        }

        system, messages = build_refinement_prompt(
            current_content, instruction, report_type, refinement_context
        )

        full_content = ""
        tokens_in    = 0
        tokens_out   = 0

        async for chunk in claude_client.stream(system, messages):
            if chunk["type"] == "text_delta":
                full_content += chunk["content"]
                yield {"event": "delta", "data": {"content": chunk["content"]}}
            elif chunk["type"] == "usage":
                tokens_in  = chunk["tokens_in"]
                tokens_out = chunk["tokens_out"]

        # Quality check on refined report (uses refinement_context as source basis)
        refined_quality = await compute_hybrid_quality_score(
            report_content=full_content,
            enriched_data=refinement_context,
            live_grounded=bool(refinement_context),
        )

        yield {
            "event": "complete",
            "data": {
                "content":       full_content,
                "tokens_in":     tokens_in,
                "tokens_out":    tokens_out,
                "quality_flags": refined_quality,
                "quality_score": refined_quality.get("score"),
                "quality_tier":  refined_quality.get("tier"),
            },
        }
