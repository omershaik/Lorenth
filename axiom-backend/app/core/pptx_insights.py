"""
Claude-powered insight extractor for Big 4-quality PPTX generation.

Extracts structured, slide-ready intelligence from a research report:
  - Executive summary (3 punchy bullets — the "bottom line up front")
  - Key statistics as callout boxes (the memorable numbers)
  - Per-section insight headlines (the "so what" for each slide)
  - Curated recommendations (action-first, prioritised)
  - Risk summary (what could go wrong)

The output of this module is passed directly to PPTXEngine so slide
titles are insights ("India's SaaS market is growing 3× faster than global average")
rather than section names ("Market Analysis").
"""

import json
import logging

from app.core.claude import claude_client

logger = logging.getLogger(__name__)

_SYSTEM = """You are a McKinsey senior engagement manager preparing a board-level presentation from a research report. Your job is to extract slide-ready intelligence — not summaries. Every headline must be an insight, not a label.

RULES:
1. Slide headlines = the "So What". "India SaaS Growing Fast" is bad. "India's SaaS Market Is Growing 3× Faster Than the Global Average" is good.
2. Bullets = supporting evidence, max 12 words each. No full paragraphs.
3. Key stats = the 2-3 most memorable numbers in the report. These become large callout boxes.
4. Recommendations = action-first verbs. "Acquire X" not "Consider acquiring X".
5. Risks = plain English, no hedging.
6. Be ruthless — every slide must earn its place. Skip sections with no real insight.

Output ONLY valid JSON in exactly this structure (no markdown, no explanation):
{
  "executive_summary": {
    "headline": "One sentence — the single most important finding in the report",
    "bullets": ["finding 1 (max 15 words)", "finding 2", "finding 3"]
  },
  "key_stats": [
    {"value": "34%", "label": "YoY market growth", "context": "India B2B SaaS, 2025"},
    {"value": "$2.4B", "label": "Addressable market", "context": "India PE segment"},
    {"value": "3×", "label": "Faster than global average", "context": "2024–2026 CAGR"}
  ],
  "section_insights": [
    {
      "section_name": "original section name from report",
      "headline": "The insight headline for this slide — what the data shows",
      "bullets": ["supporting point 1", "supporting point 2", "supporting point 3"],
      "skip": false
    }
  ],
  "recommendations": [
    {"priority": "Immediate", "action": "Action verb + specific target + timeframe"},
    {"priority": "90 Days", "action": "..."},
    {"priority": "Strategic", "action": "..."}
  ],
  "risks": [
    {"risk": "Short risk description", "severity": "High"},
    {"risk": "...", "severity": "Medium"}
  ],
  "closing_headline": "One memorable closing line — the lasting impression"
}

Rules for key_stats: extract only real numbers from the report. If no strong numbers exist, return an empty array. Never invent statistics."""


async def extract_pptx_insights(report_content: str) -> dict:
    """
    Use Claude to extract structured slide insights from a report.

    Returns a dict with executive_summary, key_stats, section_insights,
    recommendations, risks, and closing_headline.

    Falls back to an empty insights dict if extraction fails.
    """
    try:
        messages = [
            {
                "role": "user",
                "content": (
                    "Extract presentation insights from this research report. "
                    "Output only valid JSON — no markdown fences, no explanation.\n\n"
                    f"REPORT:\n\n{report_content[:18000]}"
                ),
            }
        ]
        result = await claude_client.generate(_SYSTEM, messages, max_tokens=3000)
        raw = result["content"].strip()

        # Strip accidental code fences
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
            raw = raw.strip()

        insights = json.loads(raw)
        logger.info(
            "PPTX insights extracted: %d sections, %d stats, %d recommendations",
            len(insights.get("section_insights", [])),
            len(insights.get("key_stats", [])),
            len(insights.get("recommendations", [])),
        )
        return insights

    except Exception as e:
        logger.warning("PPTX insight extraction failed (%s) — using fallback", e)
        return {}
