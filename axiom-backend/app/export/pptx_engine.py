"""
Big 4-quality PPTX export engine.

Produces board-level presentations that a McKinsey/BCG/Bain deck would be
proud of. Key differences from a naive "dump content into slides" approach:

1.  INSIGHT-FIRST HEADLINES — slide titles are the "so what" conclusion, not
    section names. Extracted by Claude (pptx_insights.py) before slide generation.

2.  BLUF STRUCTURE — Bottom Line Up Front. The deck tells the story:
    Cover → Executive Summary → Key Stats → Section Insights → Recommendations
    → Risks → Closing. Readers can stop after slide 3 and know the answer.

3.  NATIVE CHARTS — python-pptx native chart objects, not image screenshots.
    Editable in PowerPoint/Keynote. Proper axis labels, series formatting.

4.  STAT CALLOUT BOXES — big memorable numbers (e.g. "34% YoY growth") get
    their own visual treatment: large value + small label + context line.

5.  CONSISTENT GRID — 13.33 × 7.5" widescreen canvas, consistent margins
    (0.6" left gutter), footer on every slide, slide numbers.

6.  BRAND DISCIPLINE — dark background, gold accents, controlled typography.
    Max 6 bullets per slide. Max 12 words per bullet.

Dependencies: python-pptx (required), matplotlib (optional, for fallback charts)
Insight extraction: app.core.pptx_insights (Claude, async)
"""

import re
import io
import asyncio
from datetime import datetime, timezone
import logging
from typing import Optional

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE
from pptx.chart.data import ChartData
from pptx.enum.chart import XL_CHART_TYPE

from app.export.chart_generator import extract_tables_from_markdown, extract_numeric_data

logger = logging.getLogger(__name__)

# ─── Brand Palette ────────────────────────────────────────────────────────────
GOLD       = RGBColor(0xC8, 0xA9, 0x6E)
GOLD_LIGHT = RGBColor(0xE8, 0xD5, 0xA3)
DARK       = RGBColor(0x0D, 0x0D, 0x0D)   # slide background
SURFACE    = RGBColor(0x18, 0x18, 0x18)   # card / elevated surface
BORDER     = RGBColor(0x2A, 0x2A, 0x2A)   # subtle borders
WHITE      = RGBColor(0xFF, 0xFF, 0xFF)
MUTED      = RGBColor(0x88, 0x88, 0x88)
DIMMED     = RGBColor(0x55, 0x55, 0x55)

# Severity colours
SEVERITY_HIGH   = RGBColor(0xEF, 0x44, 0x44)
SEVERITY_MEDIUM = RGBColor(0xF5, 0x9E, 0x0B)
SEVERITY_LOW    = RGBColor(0x22, 0xC5, 0x5E)

# Chart palette (matches brand)
CHART_COLORS = [
    RGBColor(0xC8, 0xA9, 0x6E),  # Gold
    RGBColor(0x2E, 0x86, 0xAB),  # Blue
    RGBColor(0xA2, 0x3B, 0x72),  # Magenta
    RGBColor(0xF1, 0x8F, 0x01),  # Orange
    RGBColor(0x3B, 0x7A, 0x57),  # Green
    RGBColor(0x6C, 0x5B, 0x7B),  # Purple
]

# Layout constants
W          = Inches(13.333)
H          = Inches(7.5)
MARGIN_L   = Inches(0.65)
MARGIN_R   = Inches(0.65)
CONTENT_W  = W - MARGIN_L - MARGIN_R
FOOTER_Y   = Inches(7.05)
FOOTER_H   = Inches(0.35)


# ─── PPTXEngine ───────────────────────────────────────────────────────────────

class PPTXEngine:
    """Big 4-quality PowerPoint generation engine."""

    def __init__(self):
        self.slide_width  = W
        self.slide_height = H

    # ── Public entry point ────────────────────────────────────────────────────

    def generate(
        self,
        report_content: str,
        title: str,
        subtitle: str = "",
        watermark: bool = False,
        insights: Optional[dict] = None,
    ) -> bytes:
        """
        Generate PPTX bytes from report content.

        Args:
            report_content: Full report markdown text
            title:          Report title (cover slide)
            subtitle:       Optional subtitle (cover slide)
            watermark:      Add free-tier watermark
            insights:       Pre-extracted Claude insights dict (from pptx_insights.py).
                            If None, falls back to basic section parsing.
        """
        prs = Presentation()
        prs.slide_width  = self.slide_width
        prs.slide_height = self.slide_height

        ins = insights or {}
        tables = extract_tables_from_markdown(report_content)

        # ── Slide sequence (Big 4 structure) ─────────────────────────────────
        self._slide_cover(prs, title, subtitle, watermark)

        exec_summary = ins.get("executive_summary", {})
        if exec_summary:
            self._slide_executive_summary(prs, exec_summary)

        key_stats = ins.get("key_stats", [])
        if key_stats:
            self._slide_key_stats(prs, key_stats)

        section_insights = ins.get("section_insights", [])
        if section_insights:
            for section in section_insights:
                if section.get("skip"):
                    continue
                self._slide_section_insight(prs, section)
        else:
            # Fallback: parse sections from markdown
            for section in self._parse_sections(report_content):
                if section.get("title"):
                    self._slide_section_fallback(prs, section)

        # Native chart slides from data tables
        for i, table in enumerate(tables[:4]):
            self._slide_native_chart(prs, table, i)

        recommendations = ins.get("recommendations", [])
        if recommendations:
            self._slide_recommendations(prs, recommendations)

        risks = ins.get("risks", [])
        if risks:
            self._slide_risks(prs, risks)

        closing_headline = ins.get("closing_headline", "")
        self._slide_closing(prs, closing_headline, watermark)

        # Add slide numbers to every slide
        self._add_slide_numbers(prs)

        buf = io.BytesIO()
        prs.save(buf)
        buf.seek(0)
        logger.info("PPTX generated: %d slides for '%s'", len(prs.slides), title)
        return buf.read()

    async def generate_async(
        self,
        report_content: str,
        title: str,
        subtitle: str = "",
        watermark: bool = False,
    ) -> bytes:
        """
        Async entry point — runs Claude insight extraction then generates PPTX.
        Use this from async FastAPI routes.
        """
        from app.core.pptx_insights import extract_pptx_insights
        insights = await extract_pptx_insights(report_content)
        return self.generate(report_content, title, subtitle, watermark, insights)

    # ─────────────────────────────────────────────────────────────────────────
    # SLIDE BUILDERS
    # ─────────────────────────────────────────────────────────────────────────

    def _slide_cover(self, prs, title: str, subtitle: str, watermark: bool):
        """Full-bleed dark cover with gold accents — consulting grade."""
        slide = self._blank(prs)

        # Left gold stripe
        self._rect(slide, 0, 0, Inches(0.18), H, GOLD)

        # Top label
        self._label(slide, "AXIOM RESEARCH INTELLIGENCE",
                    MARGIN_L, Inches(1.4), Inches(9), Inches(0.4),
                    size=10, color=GOLD, bold=True, tracking=True)

        # Thin gold rule under label
        self._rule(slide, MARGIN_L, Inches(1.9), Inches(5), color=GOLD, thickness=Pt(1.5))

        # Title
        tb = self._textbox(slide, MARGIN_L, Inches(2.1), Inches(11.5), Inches(3))
        tf = tb.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = title
        p.font.size = Pt(38)
        p.font.bold = True
        p.font.color.rgb = WHITE

        # Subtitle
        if subtitle:
            p2 = tf.add_paragraph()
            p2.text = subtitle
            p2.font.size = Pt(16)
            p2.font.color.rgb = MUTED
            p2.space_before = Pt(14)

        # Date + confidential footer
        now = datetime.now(timezone.utc).strftime("%B %d, %Y")
        self._label(slide, now,
                    MARGIN_L, FOOTER_Y, Inches(5), FOOTER_H,
                    size=10, color=MUTED)
        self._label(slide, "CONFIDENTIAL" if not watermark else "AXIOM FREE TIER — UPGRADE TO REMOVE WATERMARK",
                    Inches(7), FOOTER_Y, Inches(6), FOOTER_H,
                    size=9, color=DIMMED, align=PP_ALIGN.RIGHT, italic=True)

    def _slide_executive_summary(self, prs, exec_summary: dict):
        """BLUF slide: headline + 3 key findings."""
        headline = exec_summary.get("headline", "Executive Summary")
        bullets   = exec_summary.get("bullets", [])

        slide = self._blank(prs)
        self._section_tag(slide, "BOTTOM LINE UP FRONT")
        self._slide_title(slide, headline)
        self._rule(slide, MARGIN_L, Inches(2.15), Inches(6), color=GOLD)

        # Bullets as large text callouts
        y = Inches(2.4)
        for i, bullet in enumerate(bullets[:3]):
            # Number circle
            self._circle_number(slide, i + 1, MARGIN_L, y)
            # Text
            tb = self._textbox(slide, MARGIN_L + Inches(0.55), y - Inches(0.05),
                               Inches(11.5), Inches(0.7))
            tf = tb.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.text = bullet
            p.font.size = Pt(15)
            p.font.color.rgb = WHITE
            y += Inches(1.2)

        self._footer(slide)

    def _slide_key_stats(self, prs, key_stats: list):
        """Full-width stat callout slide — the numbers that matter."""
        slide = self._blank(prs)
        self._section_tag(slide, "KEY METRICS")
        self._slide_title(slide, "The Numbers That Matter")
        self._rule(slide, MARGIN_L, Inches(2.15), Inches(4))

        stats = key_stats[:3]  # Max 3 per slide
        card_w = Inches(3.7)
        gap    = Inches(0.3)
        total_w = card_w * len(stats) + gap * (len(stats) - 1)
        start_x = (W - total_w) / 2

        for i, stat in enumerate(stats):
            x = start_x + i * (card_w + gap)
            self._stat_card(slide, x, Inches(2.5), card_w, Inches(3.8),
                            stat.get("value", ""),
                            stat.get("label", ""),
                            stat.get("context", ""))

        self._footer(slide)

    def _slide_section_insight(self, prs, section: dict):
        """Insight slide: big headline + supporting bullets."""
        headline = section.get("headline", section.get("section_name", ""))
        bullets  = section.get("bullets", [])
        tag      = section.get("section_name", "").upper()

        slide = self._blank(prs)
        self._section_tag(slide, tag)
        self._slide_title(slide, headline)
        self._rule(slide, MARGIN_L, Inches(2.15), Inches(5))

        y = Inches(2.45)
        for bullet in bullets[:6]:
            self._bullet_row(slide, bullet, MARGIN_L, y)
            y += Inches(0.65)

        self._footer(slide)

    def _slide_section_fallback(self, prs, section: dict):
        """Fallback slide when no Claude insights available."""
        title   = section.get("title", "")
        content = section.get("content", [])

        slide = self._blank(prs)
        self._slide_title(slide, title)
        self._rule(slide, MARGIN_L, Inches(1.8), Inches(4))

        y = Inches(2.1)
        for item_type, text in content[:8]:
            if item_type in ("bullet", "numbered"):
                self._bullet_row(slide, text[:120], MARGIN_L, y)
                y += Inches(0.6)
            elif item_type == "subheading":
                tb = self._textbox(slide, MARGIN_L, y, CONTENT_W, Inches(0.5))
                tf = tb.text_frame
                p  = tf.paragraphs[0]
                p.text = text
                p.font.size = Pt(15)
                p.font.bold = True
                p.font.color.rgb = GOLD
                y += Inches(0.55)

        self._footer(slide)

    def _slide_native_chart(self, prs, table: dict, idx: int):
        """Slide with a native python-pptx chart (editable in PowerPoint)."""
        series_list = extract_numeric_data(table)
        if not series_list:
            return

        series     = series_list[0]
        categories = [v[0] for v in series["values"]]
        values     = [v[1] for v in series["values"]]

        if not values or not any(v > 0 for v in values):
            return

        chart_title = table.get("context") or series.get("label") or "Data Overview"

        slide = self._blank(prs)
        self._section_tag(slide, "DATA")
        self._slide_title(slide, chart_title)
        self._rule(slide, MARGIN_L, Inches(1.75), Inches(5))

        # Build chart data
        cd = ChartData()
        cd.categories = [str(c)[:40] for c in categories]
        cd.add_series(series.get("label", "Value"), values)

        # Choose chart type: bar for >5 categories, column for ≤5
        chart_type = (
            XL_CHART_TYPE.BAR_CLUSTERED
            if len(categories) > 5
            else XL_CHART_TYPE.COLUMN_CLUSTERED
        )

        chart_shape = slide.shapes.add_chart(
            chart_type,
            MARGIN_L,
            Inches(2.0),
            CONTENT_W,
            Inches(4.8),
            cd,
        )
        chart = chart_shape.chart

        # Style the chart — wrap all in try/except (API varies by pptx version)
        try:
            chart.has_legend = False
        except Exception:
            pass
        try:
            chart.has_title = False
        except Exception:
            pass
        try:
            chart.chart_area.fill.solid()
            chart.chart_area.fill.fore_color.rgb = DARK
        except Exception:
            pass

        # Series fill colour
        try:
            series_obj = chart.series[0]
            series_obj.format.fill.solid()
            series_obj.format.fill.fore_color.rgb = CHART_COLORS[idx % len(CHART_COLORS)]
        except Exception:
            pass

        # Axis styling
        try:
            va = chart.value_axis
            va.tick_labels.font.size  = Pt(10)
            va.tick_labels.font.color.rgb = MUTED
        except Exception:
            pass
        try:
            ca = chart.category_axis
            ca.tick_labels.font.size  = Pt(10)
            ca.tick_labels.font.color.rgb = MUTED
        except Exception:
            pass

        self._footer(slide)

    def _slide_recommendations(self, prs, recommendations: list):
        """Recommendations slide with priority colour coding."""
        slide = self._blank(prs)
        self._section_tag(slide, "RECOMMENDATIONS")
        self._slide_title(slide, "Prioritised Actions")
        self._rule(slide, MARGIN_L, Inches(1.75), Inches(4))

        priority_colors = {
            "immediate": SEVERITY_HIGH,
            "quick":     SEVERITY_HIGH,
            "90 days":   GOLD,
            "medium":    GOLD,
            "strategic": RGBColor(0x22, 0xC5, 0x5E),
            "long":      RGBColor(0x22, 0xC5, 0x5E),
        }

        y = Inches(2.1)
        for rec in recommendations[:5]:
            priority = rec.get("priority", "")
            action   = rec.get("action", "")
            color    = priority_colors.get(priority.lower()[:8], GOLD)

            # Priority pill
            pill = slide.shapes.add_shape(
                MSO_SHAPE.ROUNDED_RECTANGLE,
                MARGIN_L, y + Inches(0.07),
                Inches(1.3), Inches(0.38),
            )
            pill.fill.solid()
            pill.fill.fore_color.rgb = color
            pill.line.fill.background()
            tf = pill.text_frame
            tf.margin_left   = Inches(0.08)
            tf.margin_top    = Inches(0.04)
            tf.margin_bottom = Inches(0.04)
            p = tf.paragraphs[0]
            p.text = priority.upper()
            p.font.size  = Pt(8)
            p.font.bold  = True
            p.font.color.rgb = DARK
            p.alignment  = PP_ALIGN.CENTER

            # Action text
            tb = self._textbox(slide, MARGIN_L + Inches(1.45), y, CONTENT_W - Inches(1.5), Inches(0.55))
            tf = tb.text_frame
            tf.word_wrap = True
            p2 = tf.paragraphs[0]
            p2.text = action
            p2.font.size  = Pt(14)
            p2.font.color.rgb = WHITE

            # Divider
            self._rule(slide, MARGIN_L, y + Inches(0.6), CONTENT_W, color=BORDER, thickness=Pt(0.5))
            y += Inches(0.82)

        self._footer(slide)

    def _slide_risks(self, prs, risks: list):
        """Risk register slide with severity indicators."""
        slide = self._blank(prs)
        self._section_tag(slide, "RISKS & LIMITATIONS")
        self._slide_title(slide, "Key Risk Vectors")
        self._rule(slide, MARGIN_L, Inches(1.75), Inches(4))

        sev_colors = {
            "high":   SEVERITY_HIGH,
            "medium": SEVERITY_MEDIUM,
            "low":    SEVERITY_LOW,
        }

        # Two-column layout for risks
        col_w = Inches(5.8)
        col2_x = MARGIN_L + col_w + Inches(0.4)
        y_left  = Inches(2.1)
        y_right = Inches(2.1)

        for i, risk in enumerate(risks[:8]):
            x = MARGIN_L if i % 2 == 0 else col2_x
            y = y_left   if i % 2 == 0 else y_right

            severity = risk.get("severity", "Medium")
            color    = sev_colors.get(severity.lower(), SEVERITY_MEDIUM)
            text     = risk.get("risk", "")

            # Severity dot
            dot = slide.shapes.add_shape(
                MSO_SHAPE.OVAL,
                x, y + Inches(0.1),
                Inches(0.16), Inches(0.16),
            )
            dot.fill.solid()
            dot.fill.fore_color.rgb = color
            dot.line.fill.background()

            # Risk text
            tb = self._textbox(slide, x + Inches(0.28), y, col_w - Inches(0.35), Inches(0.5))
            tf = tb.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.text = text
            p.font.size  = Pt(13)
            p.font.color.rgb = WHITE

            if i % 2 == 0:
                y_left  += Inches(0.85)
            else:
                y_right += Inches(0.85)

        self._footer(slide)

    def _slide_closing(self, prs, closing_headline: str, watermark: bool):
        """Closing slide — memorable final impression."""
        slide = self._blank(prs)

        # Left gold stripe
        self._rect(slide, 0, 0, Inches(0.18), H, GOLD)

        # Wordmark
        self._label(slide, "AXIOM",
                    MARGIN_L, Inches(2.2), Inches(6), Inches(1),
                    size=52, color=WHITE, bold=True)
        self._label(slide, "RESEARCH INTELLIGENCE",
                    MARGIN_L, Inches(3.1), Inches(8), Inches(0.5),
                    size=14, color=GOLD, bold=True, tracking=True)

        self._rule(slide, MARGIN_L, Inches(3.7), Inches(6), color=GOLD)

        if closing_headline:
            self._label(slide, f'"{closing_headline}"',
                        MARGIN_L, Inches(4.0), Inches(11), Inches(1),
                        size=15, color=MUTED, italic=True)

        self._label(slide, "Intelligence, not summary.",
                    MARGIN_L, Inches(5.2), Inches(8), Inches(0.4),
                    size=12, color=DIMMED)

        now = datetime.now(timezone.utc).strftime("%B %d, %Y")
        self._label(slide, f"Generated {now}",
                    MARGIN_L, FOOTER_Y, Inches(5), FOOTER_H,
                    size=9, color=DIMMED)

        if watermark:
            self._label(slide, "AXIOM FREE TIER — axiom.dev",
                        Inches(7), FOOTER_Y, Inches(6), FOOTER_H,
                        size=9, color=DIMMED, align=PP_ALIGN.RIGHT, italic=True)

    # ─────────────────────────────────────────────────────────────────────────
    # COMPONENT HELPERS
    # ─────────────────────────────────────────────────────────────────────────

    def _blank(self, prs) -> object:
        """Add a blank slide with dark background."""
        slide = prs.slides.add_slide(prs.slide_layouts[6])
        bg = slide.background
        bg.fill.solid()
        bg.fill.fore_color.rgb = DARK
        return slide

    def _textbox(self, slide, left, top, width, height):
        return slide.shapes.add_textbox(left, top, width, height)

    def _rect(self, slide, left, top, width, height, color: RGBColor):
        shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
        shape.fill.solid()
        shape.fill.fore_color.rgb = color
        shape.line.fill.background()
        return shape

    def _rule(self, slide, left, top, width,
              color: RGBColor = None, thickness: Pt = None):
        if color is None:
            color = BORDER
        if thickness is None:
            thickness = Pt(1)
        shape = slide.shapes.add_shape(
            MSO_SHAPE.RECTANGLE, left, top, width, Inches(0.018)
        )
        shape.fill.solid()
        shape.fill.fore_color.rgb = color
        shape.line.fill.background()

    def _label(self, slide, text: str, left, top, width, height,
               size=11, color: RGBColor = None, bold=False, italic=False,
               align=PP_ALIGN.LEFT, tracking=False):
        if color is None:
            color = MUTED
        tb = self._textbox(slide, left, top, width, height)
        tf = tb.text_frame
        p  = tf.paragraphs[0]
        run = p.add_run()
        run.text = text
        run.font.size  = Pt(size)
        run.font.bold  = bold
        run.font.italic = italic
        run.font.color.rgb = color
        p.alignment = align
        if tracking:
            # Simulate letter-spacing with char spacing
            run.font._element.attrib[
                "{http://schemas.openxmlformats.org/drawingml/2006/main}spc"
            ] = "200"  # 20pt kerning in hundredths of a point

    def _section_tag(self, slide, text: str):
        """Small uppercase gold tag at top-left."""
        self._label(slide, text,
                    MARGIN_L, Inches(0.38), Inches(8), Inches(0.35),
                    size=9, color=GOLD, bold=True, tracking=True)

    def _slide_title(self, slide, text: str):
        """Large white headline — this is the insight, not a label."""
        tb = self._textbox(slide, MARGIN_L, Inches(0.75), CONTENT_W, Inches(1.35))
        tf = tb.text_frame
        tf.word_wrap = True
        p  = tf.paragraphs[0]
        p.text = text
        p.font.size  = Pt(26)
        p.font.bold  = True
        p.font.color.rgb = WHITE

    def _footer(self, slide):
        """Consistent footer: thin rule + 'AXIOM RESEARCH' left, 'CONFIDENTIAL' right."""
        self._rule(slide, MARGIN_L, FOOTER_Y, CONTENT_W, color=BORDER)
        self._label(slide, "AXIOM RESEARCH INTELLIGENCE",
                    MARGIN_L, FOOTER_Y + Inches(0.05), Inches(5), Inches(0.28),
                    size=8, color=DIMMED)
        self._label(slide, "CONFIDENTIAL",
                    Inches(7), FOOTER_Y + Inches(0.05), Inches(6), Inches(0.28),
                    size=8, color=DIMMED, align=PP_ALIGN.RIGHT)

    def _bullet_row(self, slide, text: str, left, top):
        """Single bullet row with gold dash prefix."""
        # Dash
        dash = self._textbox(slide, left, top, Inches(0.3), Inches(0.5))
        tf = dash.text_frame
        p  = tf.paragraphs[0]
        p.text = "—"
        p.font.size  = Pt(13)
        p.font.color.rgb = GOLD

        # Text
        tb = self._textbox(slide, left + Inches(0.32), top, CONTENT_W - Inches(0.35), Inches(0.55))
        tf = tb.text_frame
        tf.word_wrap = True
        p  = tf.paragraphs[0]
        p.text = text[:140]
        p.font.size  = Pt(13)
        p.font.color.rgb = WHITE

    def _circle_number(self, slide, n: int, left, top):
        """Numbered circle for executive summary bullets."""
        circle = slide.shapes.add_shape(
            MSO_SHAPE.OVAL,
            left, top + Inches(0.05),
            Inches(0.4), Inches(0.4),
        )
        circle.fill.solid()
        circle.fill.fore_color.rgb = GOLD
        circle.line.fill.background()
        tf = circle.text_frame
        tf.margin_left   = Inches(0.05)
        tf.margin_top    = Inches(0.04)
        tf.margin_bottom = 0
        p = tf.paragraphs[0]
        p.text = str(n)
        p.font.size  = Pt(12)
        p.font.bold  = True
        p.font.color.rgb = DARK
        p.alignment  = PP_ALIGN.CENTER

    def _stat_card(self, slide, left, top, width, height,
                   value: str, label: str, context: str):
        """Large stat callout card — value / label / context."""
        # Card background
        card = slide.shapes.add_shape(
            MSO_SHAPE.ROUNDED_RECTANGLE,
            left, top, width, height,
        )
        card.fill.solid()
        card.fill.fore_color.rgb = SURFACE
        card.line.color.rgb = BORDER

        # Top gold accent bar
        accent = slide.shapes.add_shape(
            MSO_SHAPE.RECTANGLE,
            left, top, width, Inches(0.06),
        )
        accent.fill.solid()
        accent.fill.fore_color.rgb = GOLD
        accent.line.fill.background()

        # Value
        tb = self._textbox(slide, left + Inches(0.2), top + Inches(0.35),
                           width - Inches(0.4), Inches(1.5))
        tf = tb.text_frame
        p  = tf.paragraphs[0]
        p.text = value
        p.font.size  = Pt(52)
        p.font.bold  = True
        p.font.color.rgb = GOLD
        p.alignment  = PP_ALIGN.CENTER

        # Label
        tb2 = self._textbox(slide, left + Inches(0.15), top + Inches(1.75),
                            width - Inches(0.3), Inches(0.8))
        tf2 = tb2.text_frame
        tf2.word_wrap = True
        p2  = tf2.paragraphs[0]
        p2.text = label
        p2.font.size  = Pt(14)
        p2.font.bold  = True
        p2.font.color.rgb = WHITE
        p2.alignment  = PP_ALIGN.CENTER

        # Context
        if context:
            tb3 = self._textbox(slide, left + Inches(0.15), top + Inches(2.55),
                                width - Inches(0.3), Inches(0.6))
            tf3 = tb3.text_frame
            tf3.word_wrap = True
            p3  = tf3.paragraphs[0]
            p3.text = context
            p3.font.size  = Pt(11)
            p3.font.italic = True
            p3.font.color.rgb = MUTED
            p3.alignment  = PP_ALIGN.CENTER

    def _add_slide_numbers(self, prs):
        """Add slide number to bottom-right of every slide (skip cover and closing)."""
        total = len(prs.slides)
        for i, slide in enumerate(prs.slides):
            if i == 0 or i == total - 1:
                continue  # Skip cover and closing
            self._label(slide,
                        f"{i} / {total - 2}",
                        W - Inches(1.2), FOOTER_Y + Inches(0.05),
                        Inches(1.1), Inches(0.28),
                        size=8, color=DIMMED, align=PP_ALIGN.RIGHT)

    # ─────────────────────────────────────────────────────────────────────────
    # FALLBACK MARKDOWN PARSER (when no Claude insights)
    # ─────────────────────────────────────────────────────────────────────────

    def _parse_sections(self, content: str) -> list:
        sections = []
        current = {"title": "", "content": []}

        for line in content.split("\n"):
            if line.startswith("# ") or line.startswith("## "):
                if current["title"] or current["content"]:
                    sections.append(current)
                title = re.sub(r"^#+\s*", "", line).strip()
                title = re.sub(r"^\d+\.\s*", "", title)
                current = {"title": title, "content": []}
            elif line.startswith("### ") or line.startswith("#### "):
                current["content"].append(("subheading", re.sub(r"^#+\s*", "", line).strip()))
            elif re.match(r"^\s*[-*]\s", line):
                current["content"].append(("bullet", self._strip_md(line.strip()[2:].strip())))
            elif re.match(r"^\d+\.\s", line.strip()):
                current["content"].append(("numbered", self._strip_md(re.sub(r"^\d+\.\s", "", line.strip()))))
            elif line.strip() and not line.strip().startswith("|") and not line.strip().startswith("```"):
                text = self._strip_md(line.strip())
                if text:
                    current["content"].append(("text", text))

        if current["title"] or current["content"]:
            sections.append(current)
        return sections

    def _strip_md(self, text: str) -> str:
        text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
        text = re.sub(r"__(.+?)__",     r"\1", text)
        text = re.sub(r"\*(.+?)\*",     r"\1", text)
        text = re.sub(r"`(.+?)`",       r"\1", text)
        text = re.sub(r"\[(.+?)\]\(.+?\)", r"\1", text)
        return text
