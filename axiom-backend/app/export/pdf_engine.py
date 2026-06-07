"""
PDF export engine using WeasyPrint and Jinja2 templates.

Produces professional consulting-grade PDFs with:
- Branded cover page with geometric accent
- Dynamic table of contents from actual headings
- Inline SVG charts generated from report data
- Professional typography and layout
"""
import re
import markdown
from jinja2 import Template

# Lazy-load WeasyPrint so missing system libraries (libpango etc.) don't
# crash the server at startup — the error surfaces only when PDF export is called.
try:
    from weasyprint import HTML as WeasyHTML
    _WEASYPRINT_AVAILABLE = True
except Exception as _wp_err:
    WeasyHTML = None
    _WEASYPRINT_AVAILABLE = False
    import logging as _log
    _log.getLogger(__name__).warning(
        "WeasyPrint unavailable (%s). PDF export will return an error until "
        "system libraries (libpango, libcairo) are installed. "
        "See https://doc.courtbouillon.org/weasyprint/stable/first_steps.html",
        _wp_err,
    )
from datetime import datetime, timezone
import logging

from app.export.chart_generator import generate_charts_from_content

logger = logging.getLogger(__name__)


def extract_toc_from_markdown(content: str) -> list[dict]:
    """Extract headings from markdown for dynamic TOC."""
    toc = []
    for line in content.split('\n'):
        stripped = line.strip()
        if stripped.startswith('## '):
            title = re.sub(r'^#+\s*', '', stripped)
            # Strip numbering
            title = re.sub(r'^\d+\.\s*', '', title)
            anchor = re.sub(r'[^\w\s-]', '', title.lower()).replace(' ', '-')
            toc.append({'level': 2, 'title': title, 'anchor': anchor})
        elif stripped.startswith('### '):
            title = re.sub(r'^#+\s*', '', stripped)
            title = re.sub(r'^\d+\.\s*', '', title)
            anchor = re.sub(r'[^\w\s-]', '', title.lower()).replace(' ', '-')
            toc.append({'level': 3, 'title': title, 'anchor': anchor})
    return toc


def inject_charts_into_html(html_content: str, charts: list[dict]) -> str:
    """Inject SVG charts after relevant sections in the HTML."""
    for chart in charts:
        svg_block = f'<div class="chart-container">{chart["svg"]}</div>'
        # Try to insert after the first table in the content
        # Insert after </table> tags
        if '</table>' in html_content:
            html_content = html_content.replace('</table>', f'</table>\n{svg_block}', 1)
    return html_content


REPORT_HTML_TEMPLATE = """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ title }}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=Playfair+Display:wght@400;600;700&display=swap');

        * { margin: 0; padding: 0; box-sizing: border-box; }

        html, body {
            font-family: 'DM Sans', -apple-system, sans-serif;
            font-size: 10.5pt;
            line-height: 1.65;
            color: #2d2d2d;
            background: white;
        }

        @page {
            size: A4;
            margin: 0.8in 0.85in 1in 0.85in;
            @bottom-right {
                content: counter(page);
                font-family: 'DM Sans', sans-serif;
                font-size: 8.5pt;
                color: #aaa;
            }
            @bottom-left {
                content: "Lorenth Research Intelligence";
                font-family: 'DM Sans', sans-serif;
                font-size: 8.5pt;
                color: #C8A96E;
                font-weight: 600;
            }
        }

        @page :first { margin: 0; }

        {{ watermark_css }}

        /* ─── COVER PAGE ─── */
        .cover {
            width: 100%;
            height: 100vh;
            min-height: 11in;
            background: linear-gradient(160deg, #0d0d0d 0%, #1a1a1a 60%, #2a2218 100%);
            color: white;
            padding: 1.2in;
            display: flex;
            flex-direction: column;
            justify-content: flex-end;
            page-break-after: always;
            position: relative;
            overflow: hidden;
        }

        .cover::before {
            content: "";
            position: absolute;
            top: -2in;
            right: -2in;
            width: 8in;
            height: 8in;
            border: 1px solid rgba(200, 169, 110, 0.12);
            border-radius: 50%;
        }

        .cover::after {
            content: "";
            position: absolute;
            top: -0.5in;
            right: -0.5in;
            width: 5in;
            height: 5in;
            border: 1px solid rgba(200, 169, 110, 0.08);
            border-radius: 50%;
        }

        .cover-badge {
            font-size: 10pt;
            font-weight: 700;
            color: #C8A96E;
            text-transform: uppercase;
            letter-spacing: 2.5px;
            margin-bottom: 0.6in;
        }

        .cover-title {
            font-family: 'Playfair Display', serif;
            font-size: 38pt;
            font-weight: 700;
            line-height: 1.15;
            color: #ffffff;
            margin-bottom: 0.3in;
            max-width: 85%;
        }

        .cover-subtitle {
            font-size: 14pt;
            font-weight: 300;
            color: rgba(255,255,255,0.6);
            margin-bottom: 0.8in;
            max-width: 80%;
            line-height: 1.5;
        }

        .cover-accent {
            width: 2.5in;
            height: 3px;
            background: #C8A96E;
            margin-bottom: 0.5in;
        }

        .cover-meta {
            display: flex;
            gap: 1.5in;
            font-size: 9pt;
            color: rgba(255,255,255,0.45);
        }

        .cover-meta-item span:first-child {
            display: block;
            font-weight: 600;
            color: rgba(255,255,255,0.7);
            text-transform: uppercase;
            letter-spacing: 1px;
            font-size: 7.5pt;
            margin-bottom: 3pt;
        }

        /* ─── TABLE OF CONTENTS ─── */
        .toc-page {
            page-break-after: always;
            padding-top: 0.5in;
        }

        .toc-header {
            font-family: 'Playfair Display', serif;
            font-size: 22pt;
            font-weight: 700;
            color: #1a1a1a;
            margin-bottom: 0.15in;
        }

        .toc-accent {
            width: 1.5in;
            height: 2.5px;
            background: #C8A96E;
            margin-bottom: 0.5in;
        }

        .toc-list {
            list-style: none;
            padding: 0;
        }

        .toc-item {
            padding: 0.12in 0;
            border-bottom: 1px solid #f0f0f0;
            display: flex;
            justify-content: space-between;
            align-items: baseline;
        }

        .toc-item a {
            color: #2d2d2d;
            text-decoration: none;
            font-size: 11pt;
            font-weight: 500;
        }

        .toc-item.level-3 {
            padding-left: 0.35in;
        }

        .toc-item.level-3 a {
            font-size: 10pt;
            font-weight: 400;
            color: #666;
        }

        .toc-dots {
            flex: 1;
            border-bottom: 1px dotted #ddd;
            margin: 0 8pt;
        }

        /* ─── CONTENT ─── */
        .content { padding-top: 0; }

        h1 {
            font-family: 'Playfair Display', serif;
            font-size: 24pt;
            font-weight: 700;
            color: #1a1a1a;
            margin-top: 0.6in;
            margin-bottom: 0.12in;
            line-height: 1.2;
            page-break-after: avoid;
        }

        h1::after {
            content: "";
            display: block;
            width: 2in;
            height: 2.5px;
            background: #C8A96E;
            margin-top: 0.1in;
            margin-bottom: 0.3in;
        }

        h2 {
            font-family: 'Playfair Display', serif;
            font-size: 17pt;
            font-weight: 600;
            color: #1a1a1a;
            margin-top: 0.6in;
            margin-bottom: 0.2in;
            line-height: 1.25;
            page-break-after: avoid;
        }

        h3 {
            font-family: 'DM Sans', sans-serif;
            font-size: 12.5pt;
            font-weight: 600;
            color: #444;
            margin-top: 0.4in;
            margin-bottom: 0.15in;
            page-break-after: avoid;
        }

        h4, h5, h6 {
            font-size: 11pt;
            font-weight: 600;
            color: #555;
            margin-top: 0.3in;
            margin-bottom: 0.1in;
        }

        p {
            margin-bottom: 0.18in;
            text-align: justify;
            hyphens: auto;
        }

        /* Lists */
        ul, ol {
            margin-left: 0.3in;
            margin-bottom: 0.2in;
        }

        li {
            margin-bottom: 0.08in;
            line-height: 1.55;
        }

        /* Blockquotes (KEY FINDING callouts) */
        blockquote {
            background: linear-gradient(135deg, #fef9f3 0%, #fdf6ed 100%);
            border-left: 4px solid #C8A96E;
            padding: 0.25in 0.3in;
            margin: 0.3in 0;
            border-radius: 0 6pt 6pt 0;
            page-break-inside: avoid;
            font-style: normal;
            color: #333;
        }

        blockquote p { text-align: left; margin-bottom: 0.08in; }
        blockquote p:last-child { margin-bottom: 0; }

        /* Tables */
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 0.25in 0 0.35in;
            page-break-inside: avoid;
            font-size: 9.5pt;
        }

        thead { background: #1a1a1a; }

        th {
            padding: 0.12in 0.15in;
            text-align: left;
            font-weight: 600;
            color: #ffffff;
            font-size: 9pt;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }

        td {
            padding: 0.1in 0.15in;
            border-bottom: 1px solid #eee;
            vertical-align: top;
        }

        tbody tr:nth-child(even) { background: #fafaf8; }

        /* Charts */
        .chart-container {
            margin: 0.35in 0;
            page-break-inside: avoid;
            text-align: center;
        }

        .chart-container svg {
            max-width: 100%;
            height: auto;
        }

        /* Horizontal Rule */
        hr {
            border: none;
            border-top: 1px solid #e8e8e8;
            margin: 0.5in 0;
        }

        /* Code */
        pre {
            background: #f8f8f6;
            border-left: 3px solid #C8A96E;
            padding: 0.2in;
            font-family: 'Courier New', monospace;
            font-size: 8.5pt;
            margin: 0.2in 0;
            page-break-inside: avoid;
            overflow-x: auto;
        }

        code {
            font-family: 'Courier New', monospace;
            font-size: 9pt;
            background: #f5f5f3;
            padding: 1pt 4pt;
            border-radius: 2pt;
        }

        pre code { background: none; padding: 0; }

        /* Links */
        a { color: #C8A96E; text-decoration: none; }

        /* Strong emphasis */
        strong { font-weight: 600; color: #1a1a1a; }

        /* Section number accent */
        .section-number {
            color: #C8A96E;
            font-weight: 700;
        }
    </style>
</head>
<body>
    <!-- COVER PAGE -->
    <div class="cover">
        <div class="cover-badge">Lorenth Research Intelligence</div>
        <div class="cover-accent"></div>
        <h1 class="cover-title">{{ title }}</h1>
        {% if subtitle %}
        <p class="cover-subtitle">{{ subtitle }}</p>
        {% endif %}
        <div class="cover-meta">
            <div class="cover-meta-item">
                <span>Date</span>
                {{ now }}
            </div>
            <div class="cover-meta-item">
                <span>Classification</span>
                General Distribution
            </div>
            <div class="cover-meta-item">
                <span>Platform</span>
                Lorenth Research Intelligence
            </div>
        </div>
    </div>

    <!-- TABLE OF CONTENTS -->
    {% if toc_items %}
    <div class="toc-page">
        <div class="toc-header">Contents</div>
        <div class="toc-accent"></div>
        <ul class="toc-list">
            {% for item in toc_items %}
            <li class="toc-item level-{{ item.level }}">
                <a href="#{{ item.anchor }}">{{ item.title }}</a>
                <span class="toc-dots"></span>
            </li>
            {% endfor %}
        </ul>
    </div>
    {% endif %}

    <!-- REPORT CONTENT -->
    <div class="content">
        {{ content | safe }}
    </div>
</body>
</html>
"""

WATERMARK_CSS = """
@page {
    @bottom-center {
        content: "Generated with Lorenth Free — lorenth.ai";
        font-size: 8pt;
        color: #bbb;
    }
}
"""


class PDFEngine:
    """PDF generation engine using WeasyPrint."""

    def __init__(self):
        self.markdown_extensions = [
            "tables",
            "fenced_code",
            "toc",
            "extra",
            "codehilite",
        ]

    def generate(
        self,
        report_content: str,
        title: str,
        subtitle: str = "",
        watermark: bool = False,
    ) -> bytes:
        """Generate PDF from report content."""
        # Convert markdown to HTML
        html_content = markdown.markdown(
            report_content, extensions=self.markdown_extensions
        )

        # Generate charts from report data
        try:
            charts = generate_charts_from_content(report_content, max_charts=4)
            if charts:
                html_content = inject_charts_into_html(html_content, charts)
                logger.info(f"Injected {len(charts)} charts into PDF")
        except Exception as e:
            logger.warning(f"Chart generation failed (non-fatal): {e}")

        # Extract dynamic TOC
        toc_items = extract_toc_from_markdown(report_content)

        # Watermark CSS
        watermark_css = WATERMARK_CSS if watermark else ""

        # Render template
        template = Template(REPORT_HTML_TEMPLATE)
        now = datetime.now(timezone.utc).strftime("%B %d, %Y")

        full_html = template.render(
            title=title,
            subtitle=subtitle,
            content=html_content,
            toc_items=toc_items,
            watermark_css=watermark_css,
            now=now,
        )

        # Generate PDF
        if not _WEASYPRINT_AVAILABLE:
            raise RuntimeError(
                "PDF export is unavailable: WeasyPrint system libraries (libpango, libcairo) "
                "are not installed. Run: brew install pango cairo gdk-pixbuf"
            )
        try:
            pdf_bytes = WeasyHTML(string=full_html).write_pdf()
            logger.info(f"Generated PDF for report: {title}")
            return pdf_bytes
        except Exception as e:
            logger.error(f"PDF generation error: {e}")
            raise
