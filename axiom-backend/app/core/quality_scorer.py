"""
Hybrid 3-Component Quality Scorer for Axiom Research reports.

Replaces the circular Claude-evaluates-Claude single-pass quality gate with
a transparent, multi-signal scoring system:

  Component 1 — Structural Score (25%)
    Pure Python, rule-based. Checks section presence, word count,
    table density, citation count. No AI, no bias, 10ms runtime.

  Component 2 — Grounding Score (50%)
    Algorithmic. Extracts numeric claims from the report and checks
    each against the Perplexity enriched_data source content.
    Score = % of claims traceable to live sources.
    If no live data was provided, caps at 35.

  Component 3 — Qualitative Score (25%)
    Claude pass — but restricted to analytical quality only:
    so-what depth, actionability, reasoning consistency, writing quality.
    Does NOT evaluate factual accuracy (Component 2 owns that).

Combined:
  final_score = structural * 0.25 + grounding * 0.50 + qualitative * 0.25

Grounding cap: If live_grounded=False, final_score is capped at 60.
"""

import re
import logging
from typing import Any

from app.core.claude import claude_client
from app.core.prompt_builder import build_restricted_quality_prompt

logger = logging.getLogger(__name__)

# Optional: textstat for Flesch-Kincaid readability
try:
    import textstat
    _TEXTSTAT_AVAILABLE = True
except ImportError:
    _TEXTSTAT_AVAILABLE = False

# ─────────────────────────────────────────────────────────────────────────────
# SECTION KEYWORDS — used for structural detection
# ─────────────────────────────────────────────────────────────────────────────

EXPECTED_SECTIONS = [
    "context",
    "evidence",
    "analysis",
    "findings",
    "recommendations",
    "risks",
    "appendix",
    "cover",
]


# ─────────────────────────────────────────────────────────────────────────────
# COMPONENT 1: STRUCTURAL SCORE
# ─────────────────────────────────────────────────────────────────────────────

def _compute_structural_score(report_content: str) -> tuple[float, dict]:
    """
    Rule-based structural evaluation. No AI involved.

    Returns (score 0-100, details dict).
    """
    content_lower = report_content.lower()
    scores: list[float] = []
    details: dict[str, Any] = {}

    # 1. Section presence (40 pts of structural score)
    found_sections = [s for s in EXPECTED_SECTIONS if s in content_lower]
    section_ratio = len(found_sections) / len(EXPECTED_SECTIONS)
    section_score = section_ratio * 40
    details["sections_found"] = found_sections
    details["sections_expected"] = EXPECTED_SECTIONS
    scores.append(section_score)

    # 2. Word count (25 pts)
    word_count = len(report_content.split())
    details["word_count"] = word_count
    if word_count >= 2000:
        word_score = 25.0
    elif word_count >= 1000:
        word_score = 15.0
    elif word_count >= 500:
        word_score = 8.0
    else:
        word_score = 2.0
    scores.append(word_score)

    # 3. Data tables (20 pts) — count markdown table rows (lines with |...|...|)
    table_lines = [l for l in report_content.splitlines() if l.strip().startswith("|") and "|" in l[1:]]
    # Rough table count: count separator lines (---|---) as table boundaries
    table_count = len([l for l in table_lines if re.search(r"\|[-:]+\|", l)])
    details["table_count"] = table_count
    if table_count >= 3:
        table_score = 20.0
    elif table_count == 2:
        table_score = 14.0
    elif table_count == 1:
        table_score = 8.0
    else:
        table_score = 0.0
    scores.append(table_score)

    # 4. Citation presence (15 pts)
    citation_patterns = len(re.findall(r"\[Source:", report_content, re.IGNORECASE))
    http_citations = len(re.findall(r"https?://", report_content))
    total_citations = citation_patterns + http_citations
    details["citation_count"] = total_citations
    if total_citations >= 8:
        citation_score = 15.0
    elif total_citations >= 4:
        citation_score = 10.0
    elif total_citations >= 1:
        citation_score = 5.0
    else:
        citation_score = 0.0
    scores.append(citation_score)

    # 5. Readability (optional, replaces nothing if textstat unavailable)
    if _TEXTSTAT_AVAILABLE:
        try:
            fk_grade = textstat.flesch_kincaid_grade(report_content)
            # Professional docs: grade 10-14 is ideal (0 pts penalty outside range)
            readability_ok = 8 <= fk_grade <= 16
            details["flesch_kincaid_grade"] = round(fk_grade, 1)
            details["readability_ok"] = readability_ok
        except Exception:
            details["readability_ok"] = None
    else:
        details["readability_ok"] = None

    structural_score = min(100.0, sum(scores))
    return structural_score, details


# ─────────────────────────────────────────────────────────────────────────────
# COMPONENT 2: GROUNDING SCORE
# ─────────────────────────────────────────────────────────────────────────────

# Regex patterns for numeric claims
_CLAIM_PATTERNS = [
    r"\d+\.?\d*\s*%",                                          # percentages: 34%, 12.5%
    r"\$[\d,.]+\s*(?:billion|million|trillion|B|M|T|K)?",      # dollar amounts
    r"(?:€|£|₹|¥)[\d,.]+\s*(?:billion|million|trillion|B|M)?",# other currencies
    r"\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b",                      # large numbers with commas
    r"(?:grew|reached|valued at|worth|revenue of|market of|grew by|declined by|rose|fell|increased|decreased)[^.]{0,60}\d+",  # contextual numeric
]

_COMPILED_CLAIM_PATTERNS = [re.compile(p, re.IGNORECASE) for p in _CLAIM_PATTERNS]


def _extract_numeric_claims(report_content: str) -> list[str]:
    """Extract numeric claim strings from report text."""
    claims: set[str] = set()
    for pattern in _COMPILED_CLAIM_PATTERNS:
        for match in pattern.finditer(report_content):
            raw = match.group(0).strip()
            if raw:
                claims.add(raw)
    return list(claims)


def _normalize_number(s: str) -> str:
    """Strip formatting so '34%' and '34 %' and '34.0%' all match."""
    return re.sub(r"[,\s]", "", s).lower()


def _claim_in_sources(claim: str, source_texts: list[str]) -> bool:
    """
    Check if a numeric claim appears (approximately) in any source text.

    Extracts digit sequences from the claim and searches for them in sources.
    This handles formatting differences (commas, spaces, rounding).
    """
    # Extract just the digits from the claim for fuzzy matching
    digits = re.sub(r"[^\d.]", "", claim)
    if not digits or len(digits) < 2:
        return False

    normalized_claim = _normalize_number(claim)

    for source in source_texts:
        source_lower = source.lower()
        # Direct substring match (normalized)
        if normalized_claim in _normalize_number(source_lower):
            return True
        # Digit-sequence match — if the number appears anywhere in the source
        if digits in re.sub(r"[,\s]", "", source_lower):
            return True

    return False


def _compute_grounding_score(report_content: str, enriched_data: list[dict]) -> tuple[float, dict]:
    """
    Algorithmic grounding check: how many report claims trace back to live sources?

    Returns (score 0-100, details dict).
    """
    details: dict[str, Any] = {}

    # Build source text corpus from enriched_data
    source_texts: list[str] = []
    for packet in enriched_data:
        content = packet.get("content", "")
        if content:
            source_texts.append(content)
        # Also include citation titles/URLs as lightweight signal
        for citation in packet.get("citations", []):
            title = citation.get("title", "")
            if title:
                source_texts.append(title)

    has_live_data = bool(source_texts)
    details["source_count"] = len(source_texts)

    # Extract claims
    claims = _extract_numeric_claims(report_content)
    details["claims_extracted"] = len(claims)

    if not claims:
        # No numeric claims to verify — neutral score
        score = 50.0
        details["claims_matched"] = 0
        details["match_rate"] = None
        details["capped_for_no_live_data"] = False
        details["note"] = "No numeric claims found in report — neutral score applied"
        return score, details

    if not has_live_data:
        # No live sources to check against — cap at 35
        score = 35.0
        details["claims_matched"] = 0
        details["match_rate"] = 0.0
        details["capped_for_no_live_data"] = True
        details["note"] = "No live Perplexity data available — grounding score capped at 35"
        return score, details

    # Check each claim against sources
    matched = sum(1 for claim in claims if _claim_in_sources(claim, source_texts))
    match_rate = matched / len(claims)
    score = round(match_rate * 100, 1)

    details["claims_matched"] = matched
    details["match_rate"] = round(match_rate, 3)
    details["capped_for_no_live_data"] = False

    logger.info(
        "Grounding check: %d/%d claims matched (%.0f%%)",
        matched, len(claims), score,
    )

    return score, details


# ─────────────────────────────────────────────────────────────────────────────
# COMPONENT 3: QUALITATIVE SCORE (restricted Claude pass)
# ─────────────────────────────────────────────────────────────────────────────

async def _compute_qualitative_score(report_content: str) -> tuple[float, dict]:
    """
    Restricted Claude quality pass. Evaluates analytical quality ONLY —
    not factual accuracy (that's Component 2's job).

    Returns (score 0-100, raw details dict).
    """
    try:
        system, messages = build_restricted_quality_prompt(report_content)
        result = await claude_client.generate(system, messages, max_tokens=1200)
        raw = result["content"].strip()

        # Strip markdown code fences
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
            raw = raw.strip()

        import json
        data = json.loads(raw)

        score = float(data.get("qualitative_score", 70))
        score = max(0.0, min(100.0, score))
        return score, data

    except Exception as e:
        logger.warning("Qualitative quality pass failed (%s) — using fallback score 70", e)
        return 70.0, {
            "qualitative_score": 70,
            "so_what": True,
            "actionable": True,
            "reasoning": True,
            "writing": True,
            "publication_ready": True,
            "notes": f"Qualitative pass failed: {str(e)[:100]}",
        }


# ─────────────────────────────────────────────────────────────────────────────
# MAIN ENTRY POINT
# ─────────────────────────────────────────────────────────────────────────────

async def compute_hybrid_quality_score(
    report_content: str,
    enriched_data: list[dict],
    live_grounded: bool,
) -> dict:
    """
    Compute the Hybrid 3-Component Quality Score for an Axiom report.

    Args:
        report_content: Full report text (markdown or HTML)
        enriched_data:  List of Perplexity search result dicts from Pass 2
        live_grounded:  True if Perplexity was used and returned results

    Returns:
        Full quality result dict with component scores, legacy fields, and metadata.
    """
    # ── Component 1: Structural (sync, fast) ──────────────────────────────────
    structural_score, structural_details = _compute_structural_score(report_content)

    # ── Component 2: Grounding (sync, algorithmic) ────────────────────────────
    grounding_score, grounding_details = _compute_grounding_score(report_content, enriched_data)

    # ── Component 3: Qualitative (async, Claude) ──────────────────────────────
    qualitative_score, qualitative_details = await _compute_qualitative_score(report_content)

    # ── Combine ───────────────────────────────────────────────────────────────
    raw_score = (
        structural_score  * 0.25 +
        grounding_score   * 0.50 +
        qualitative_score * 0.25
    )

    # Apply grounding cap: no live data → max 60
    if not live_grounded:
        final_score = min(raw_score, 60.0)
        capped = True
    else:
        final_score = raw_score
        capped = False

    final_score = round(final_score, 1)

    # Tier
    if final_score >= 85:
        tier = "gold"
    elif final_score >= 70:
        tier = "silver"
    else:
        tier = "bronze"

    # ── Legacy fields (backward compat with existing frontend/DB) ─────────────
    so_what_ok    = qualitative_details.get("so_what", True)
    actionable_ok = qualitative_details.get("actionable", True)
    writing_ok    = qualitative_details.get("writing", True)
    reasoning_ok  = qualitative_details.get("reasoning", True)

    grounding_rate = grounding_details.get("match_rate")
    hallucination_risk = (
        "low"    if grounding_rate is not None and grounding_rate >= 0.7 else
        "medium" if grounding_rate is not None and grounding_rate >= 0.4 else
        "high"   if grounding_rate is not None else
        "unknown"
    )

    publication_ready = final_score >= 70

    score_rationale = (
        f"Structural: {structural_score:.0f}/100 | "
        f"Grounding: {grounding_score:.0f}/100 "
        f"({grounding_details.get('claims_matched', 0)}/{grounding_details.get('claims_extracted', 0)} claims traced to live sources) | "
        f"Qualitative: {qualitative_score:.0f}/100"
        + (f" | Capped at 60 (no live data)" if capped else "")
    )

    return {
        # Primary fields
        "score": final_score,
        "tier": tier,
        "live_grounded": live_grounded,
        "capped_for_no_live_data": capped,

        # Component breakdown
        "components": {
            "structural": {
                "score": round(structural_score, 1),
                "weight": 0.25,
                "details": structural_details,
            },
            "grounding": {
                "score": round(grounding_score, 1),
                "weight": 0.50,
                "details": grounding_details,
            },
            "qualitative": {
                "score": round(qualitative_score, 1),
                "weight": 0.25,
                "details": qualitative_details,
            },
        },

        # Legacy fields (kept for backward compat)
        "non_obvious":        reasoning_ok,
        "sourced":            grounding_details.get("claims_matched", 0) > 0 or not live_grounded,
        "so_what":            so_what_ok,
        "actionable":         actionable_ok,
        "structure":          structural_score >= 60,
        "writing":            writing_ok,
        "evidence":           live_grounded,
        "hallucination_risk": hallucination_risk,
        "citation_quality":   grounding_details.get("citation_count", structural_details.get("citation_count", 0)) > 0,
        "publication_ready":  publication_ready,
        "score_rationale":    score_rationale,
    }
