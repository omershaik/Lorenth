"""
DOCX export engine using python-docx.

Converts Markdown report content into a professional Word document
with Lorenth branding, proper heading hierarchy, formatted tables, and charts.
"""
import re
import io
import markdown
from datetime import datetime, timezone
import logging

from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

from app.export.chart_generator import extract_tables_from_markdown, extract_numeric_data, COLORS
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml.ns import qn

logger = logging.getLogger(__name__)

# Lorenth brand colors
LORENTH_GOLD = RGBColor(0xC8, 0xA9, 0x6E)
LORENTH_DARK = RGBColor(0x1A, 0x1A, 0x1A)
LORENTH_GRAY = RGBColor(0x66, 0x66, 0x66)
LORENTH_LIGHT_GRAY = RGBColor(0x99, 0x99, 0x99)


class DOCXEngine:
    """Word document generation engine using python-docx."""

    def generate(
        self,
        report_content: str,
        title: str,
        subtitle: str = "",
        watermark: bool = False,
    ) -> bytes:
        """
        Generate DOCX from report content.

        Args:
            report_content: Markdown content of the report
            title: Report title
            subtitle: Optional report subtitle
            watermark: Whether to add free tier watermark

        Returns:
            DOCX bytes
        """
        doc = Document()

        # Set default font
        style = doc.styles['Normal']
        font = style.font
        font.name = 'Calibri'
        font.size = Pt(11)
        font.color.rgb = RGBColor(0x33, 0x33, 0x33)

        # Configure heading styles
        self._setup_heading_styles(doc)

        # Add cover page
        self._add_cover_page(doc, title, subtitle, watermark)

        # Parse and add content
        self._add_content(doc, report_content)

        # Add charts from data tables
        self._add_charts(doc, report_content)

        # Add footer
        self._add_footer(doc, watermark)

        # Write to bytes
        buffer = io.BytesIO()
        doc.save(buffer)
        buffer.seek(0)

        logger.info(f"Generated DOCX for report: {title}")
        return buffer.read()

    def _setup_heading_styles(self, doc: Document):
        """Configure heading styles with Lorenth branding."""
        for level in range(1, 4):
            style_name = f'Heading {level}'
            if style_name in doc.styles:
                style = doc.styles[style_name]
                font = style.font
                font.color.rgb = LORENTH_DARK

                if level == 1:
                    font.size = Pt(24)
                    font.bold = True
                elif level == 2:
                    font.size = Pt(18)
                    font.bold = True
                elif level == 3:
                    font.size = Pt(14)
                    font.bold = True
                    font.color.rgb = LORENTH_GRAY

    def _add_cover_page(self, doc: Document, title: str, subtitle: str, watermark: bool):
        """Add professional cover page."""
        # Add spacing at the top
        for _ in range(4):
            doc.add_paragraph()

        # Lorenth badge
        badge = doc.add_paragraph()
        badge.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = badge.add_run('LORENTH RESEARCH INTELLIGENCE')
        run.font.size = Pt(11)
        run.font.color.rgb = LORENTH_GOLD
        run.font.bold = True

        # Title
        title_para = doc.add_paragraph()
        title_para.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = title_para.add_run(title)
        run.font.size = Pt(36)
        run.font.color.rgb = LORENTH_DARK
        run.font.bold = True

        # Subtitle
        if subtitle:
            sub_para = doc.add_paragraph()
            sub_para.alignment = WD_ALIGN_PARAGRAPH.LEFT
            run = sub_para.add_run(subtitle)
            run.font.size = Pt(16)
            run.font.color.rgb = LORENTH_GRAY

        # Add spacing
        for _ in range(6):
            doc.add_paragraph()

        # Metadata
        now = datetime.now(timezone.utc).strftime("%B %d, %Y")
        meta = doc.add_paragraph()
        meta.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = meta.add_run(f'Generated: {now}')
        run.font.size = Pt(10)
        run.font.color.rgb = LORENTH_LIGHT_GRAY

        platform = doc.add_paragraph()
        platform.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = platform.add_run('Lorenth Research Intelligence Platform')
        run.font.size = Pt(10)
        run.font.color.rgb = LORENTH_LIGHT_GRAY

        if watermark:
            wm = doc.add_paragraph()
            wm.alignment = WD_ALIGN_PARAGRAPH.LEFT
            run = wm.add_run('Generated with Lorenth Free — lorenth.ai')
            run.font.size = Pt(9)
            run.font.color.rgb = LORENTH_LIGHT_GRAY
            run.font.italic = True

        # Page break after cover
        doc.add_page_break()

    def _add_content(self, doc: Document, content: str):
        """Parse markdown content and add to document."""
        lines = content.split('\n')
        i = 0
        in_table = False
        table_rows = []
        in_code_block = False
        code_lines = []

        while i < len(lines):
            line = lines[i]

            # Code blocks
            if line.strip().startswith('```'):
                if in_code_block:
                    # End code block
                    code_text = '\n'.join(code_lines)
                    para = doc.add_paragraph()
                    run = para.add_run(code_text)
                    run.font.name = 'Consolas'
                    run.font.size = Pt(9)
                    run.font.color.rgb = LORENTH_GRAY
                    code_lines = []
                    in_code_block = False
                else:
                    in_code_block = True
                i += 1
                continue

            if in_code_block:
                code_lines.append(line)
                i += 1
                continue

            # Table rows
            if '|' in line and line.strip().startswith('|'):
                cells = [c.strip() for c in line.strip().split('|')[1:-1]]
                # Skip separator rows like |---|---|
                if cells and all(re.match(r'^[-:]+$', c) for c in cells):
                    i += 1
                    continue
                if not in_table:
                    in_table = True
                    table_rows = []
                table_rows.append(cells)
                i += 1
                continue
            elif in_table:
                # End of table
                self._add_table(doc, table_rows)
                table_rows = []
                in_table = False

            # Headings
            if line.startswith('# '):
                doc.add_heading(line[2:].strip(), level=1)
            elif line.startswith('## '):
                doc.add_heading(line[3:].strip(), level=2)
            elif line.startswith('### '):
                doc.add_heading(line[4:].strip(), level=3)
            elif line.startswith('#### '):
                doc.add_heading(line[5:].strip(), level=4)
            # Blockquotes
            elif line.startswith('> '):
                para = doc.add_paragraph()
                para.style = doc.styles['Normal']
                # Add left indent to simulate blockquote
                para.paragraph_format.left_indent = Cm(1.5)
                text = line[2:].strip()
                text = self._strip_inline_markdown(text)
                run = para.add_run(text)
                run.font.italic = True
                run.font.color.rgb = LORENTH_GRAY
            # Bullet points
            elif line.strip().startswith('- ') or line.strip().startswith('* '):
                text = line.strip()[2:].strip()
                text = self._strip_inline_markdown(text)
                para = doc.add_paragraph(text, style='List Bullet')
            # Numbered lists
            elif re.match(r'^\d+\.\s', line.strip()):
                text = re.sub(r'^\d+\.\s', '', line.strip())
                text = self._strip_inline_markdown(text)
                para = doc.add_paragraph(text, style='List Number')
            # Horizontal rule
            elif line.strip() in ('---', '***', '___'):
                para = doc.add_paragraph()
                # Add a thin line
                run = para.add_run('_' * 60)
                run.font.color.rgb = RGBColor(0xE0, 0xE0, 0xE0)
                run.font.size = Pt(8)
            # Empty line
            elif line.strip() == '':
                pass  # Skip blank lines
            # Regular paragraph
            else:
                text = self._strip_inline_markdown(line.strip())
                if text:
                    para = doc.add_paragraph()
                    self._add_formatted_run(para, line.strip())

            i += 1

        # Handle any remaining table
        if in_table and table_rows:
            self._add_table(doc, table_rows)

    def _strip_inline_markdown(self, text: str) -> str:
        """Remove inline markdown formatting for plain text contexts."""
        # Bold
        text = re.sub(r'\*\*(.+?)\*\*', r'\1', text)
        text = re.sub(r'__(.+?)__', r'\1', text)
        # Italic
        text = re.sub(r'\*(.+?)\*', r'\1', text)
        text = re.sub(r'_(.+?)_', r'\1', text)
        # Inline code
        text = re.sub(r'`(.+?)`', r'\1', text)
        # Links
        text = re.sub(r'\[(.+?)\]\(.+?\)', r'\1', text)
        return text

    def _add_formatted_run(self, para, text: str):
        """Add a paragraph with basic inline formatting (bold, italic)."""
        # Simple approach: split on bold/italic markers
        parts = re.split(r'(\*\*.*?\*\*|\*.*?\*)', text)
        for part in parts:
            if part.startswith('**') and part.endswith('**'):
                run = para.add_run(part[2:-2])
                run.font.bold = True
            elif part.startswith('*') and part.endswith('*'):
                run = para.add_run(part[1:-1])
                run.font.italic = True
            else:
                # Strip remaining markdown
                clean = self._strip_inline_markdown(part)
                if clean:
                    para.add_run(clean)

    def _add_table(self, doc: Document, rows: list):
        """Add a formatted table to the document."""
        if not rows or not rows[0]:
            return

        num_cols = len(rows[0])
        table = doc.add_table(rows=len(rows), cols=num_cols)
        table.style = 'Light Grid Accent 1'

        for i, row_data in enumerate(rows):
            row = table.rows[i]
            for j, cell_text in enumerate(row_data):
                if j < num_cols:
                    cell = row.cells[j]
                    cell.text = self._strip_inline_markdown(cell_text)
                    # Bold the header row
                    if i == 0:
                        for paragraph in cell.paragraphs:
                            for run in paragraph.runs:
                                run.font.bold = True
                                run.font.size = Pt(10)

        doc.add_paragraph()  # Spacing after table

    def _add_charts(self, doc: Document, content: str):
        """Generate and add matplotlib charts from report data tables."""
        try:
            import matplotlib
            matplotlib.use('Agg')
            import matplotlib.pyplot as plt
            import matplotlib.ticker as ticker
        except ImportError:
            logger.warning("matplotlib not available; skipping DOCX charts")
            return

        tables = extract_tables_from_markdown(content)

        for table in tables[:3]:  # Max 3 charts
            series_list = extract_numeric_data(table)
            if not series_list:
                continue

            series = series_list[0]
            categories = [v[0] for v in series['values']]
            values = [v[1] for v in series['values']]
            chart_title = table['context'] or series['label'] or "Data Overview"

            if not values or max(values) == 0:
                continue

            # Create chart
            fig, ax = plt.subplots(figsize=(6.5, 3.5))
            fig.patch.set_facecolor('#fafaf8')
            ax.set_facecolor('#fafaf8')

            colors = [COLORS[i % len(COLORS)] for i in range(len(categories))]
            bars = ax.barh(range(len(categories)), values, color=colors, height=0.6, alpha=0.85)
            ax.set_yticks(range(len(categories)))
            ax.set_yticklabels([c[:30] for c in categories], fontsize=9)
            ax.invert_yaxis()
            ax.set_title(chart_title, fontsize=12, fontweight='bold', pad=12, color='#1a1a1a')
            ax.spines['top'].set_visible(False)
            ax.spines['right'].set_visible(False)
            ax.spines['left'].set_visible(False)
            ax.tick_params(left=False)

            # Add value labels
            for bar, val in zip(bars, values):
                val_display = f"{val:,.1f}" if val != int(val) else f"{int(val):,}"
                ax.text(bar.get_width() + max(values) * 0.02, bar.get_y() + bar.get_height() / 2,
                        val_display, va='center', fontsize=9, fontweight='600', color='#333')

            plt.tight_layout()

            # Save to buffer
            buf = io.BytesIO()
            fig.savefig(buf, format='png', dpi=150, bbox_inches='tight', facecolor='#fafaf8')
            plt.close(fig)
            buf.seek(0)

            # Add to doc
            doc.add_paragraph()  # Spacing
            doc.add_picture(buf, width=Inches(6))
            doc.add_paragraph()  # Spacing

    def _add_footer(self, doc: Document, watermark: bool):
        """Add footer to document."""
        doc.add_paragraph()
        para = doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = para.add_run('─' * 40)
        run.font.color.rgb = RGBColor(0xE0, 0xE0, 0xE0)
        run.font.size = Pt(8)

        footer = doc.add_paragraph()
        footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = footer.add_run('Lorenth Research Intelligence Platform')
        run.font.size = Pt(9)
        run.font.color.rgb = LORENTH_LIGHT_GRAY
        run.font.bold = True

        now = datetime.now(timezone.utc).strftime("%B %d, %Y")
        date_para = doc.add_paragraph()
        date_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = date_para.add_run(f'Generated on {now}')
        run.font.size = Pt(8)
        run.font.color.rgb = LORENTH_LIGHT_GRAY
