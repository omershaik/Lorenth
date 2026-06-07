"""
Chart generator for Lorenth report exports.

Parses report content to extract tabular data and generates
SVG charts (for PDF/HTML) and python-pptx/docx chart objects.
"""
import re
import math
import logging

logger = logging.getLogger(__name__)

# Lorenth brand palette
COLORS = [
    "#C8A96E",  # Gold (primary)
    "#2E86AB",  # Blue
    "#A23B72",  # Magenta
    "#F18F01",  # Orange
    "#3B7A57",  # Green
    "#6C5B7B",  # Purple
    "#C44D58",  # Red
    "#45B69C",  # Teal
]


def extract_tables_from_markdown(content: str) -> list[dict]:
    """
    Extract tables from markdown content.

    Returns list of dicts with:
    - headers: list of column names
    - rows: list of row data (list of lists)
    - context: text before the table (for chart title)
    """
    tables = []
    lines = content.split('\n')
    i = 0

    while i < len(lines):
        line = lines[i].strip()

        # Detect table start (line with | characters)
        if '|' in line and line.startswith('|') and line.endswith('|'):
            cells = [c.strip() for c in line.split('|')[1:-1]]

            # Check next line is separator
            if i + 1 < len(lines):
                next_line = lines[i + 1].strip()
                sep_cells = [c.strip() for c in next_line.split('|')[1:-1]]
                if sep_cells and all(re.match(r'^[-:]+$', c) for c in sep_cells):
                    # This is a proper markdown table
                    headers = cells
                    rows = []
                    i += 2  # Skip header and separator

                    while i < len(lines):
                        row_line = lines[i].strip()
                        if '|' in row_line and row_line.startswith('|'):
                            row_cells = [c.strip() for c in row_line.split('|')[1:-1]]
                            rows.append(row_cells)
                            i += 1
                        else:
                            break

                    # Get context (heading before the table)
                    context = ""
                    for j in range(max(0, i - len(rows) - 3), i - len(rows) - 1):
                        if j >= 0 and j < len(lines):
                            ctx_line = lines[j].strip()
                            if ctx_line.startswith('#'):
                                context = re.sub(r'^#+\s*', '', ctx_line)
                                break

                    if headers and rows:
                        tables.append({
                            'headers': headers,
                            'rows': rows,
                            'context': context,
                        })
                    continue

        i += 1

    return tables


def extract_numeric_data(table: dict) -> list[dict]:
    """
    Extract chartable numeric data from a table.

    Returns list of series, each with:
    - label: str
    - values: list of (category, number) pairs
    """
    headers = table['headers']
    rows = table['rows']

    if len(headers) < 2 or len(rows) < 2:
        return []

    # Find numeric columns
    numeric_cols = []
    for col_idx in range(1, len(headers)):
        numeric_count = 0
        for row in rows:
            if col_idx < len(row):
                val = re.sub(r'[₹$€£%,\s]', '', row[col_idx])
                try:
                    float(val)
                    numeric_count += 1
                except (ValueError, IndexError):
                    pass
        if numeric_count >= len(rows) * 0.5:  # At least 50% numeric
            numeric_cols.append(col_idx)

    if not numeric_cols:
        return []

    series = []
    for col_idx in numeric_cols:
        values = []
        for row in rows:
            label = row[0] if row else ""
            # Strip markdown formatting
            label = re.sub(r'\*\*(.+?)\*\*', r'\1', label)
            val_str = row[col_idx] if col_idx < len(row) else "0"
            val_str = re.sub(r'[₹$€£%,\s]', '', val_str)
            # Handle ranges like "28-42" — take midpoint
            range_match = re.match(r'^([\d.]+)[–\-]([\d.]+)$', val_str)
            if range_match:
                val = (float(range_match.group(1)) + float(range_match.group(2))) / 2
            else:
                try:
                    val = float(val_str)
                except ValueError:
                    val = 0
            values.append((label, val))

        series.append({
            'label': headers[col_idx],
            'values': values,
        })

    return series


def generate_bar_chart_svg(
    title: str,
    categories: list[str],
    values: list[float],
    value_label: str = "",
    width: int = 700,
    height: int = 350,
    color: str = COLORS[0],
) -> str:
    """Generate an SVG horizontal bar chart."""
    if not values or max(values) == 0:
        return ""

    margin_left = 200
    margin_right = 80
    margin_top = 50
    margin_bottom = 30
    chart_width = width - margin_left - margin_right
    chart_height = height - margin_top - margin_bottom
    max_val = max(values) * 1.15  # 15% headroom

    bar_height = min(35, chart_height / max(len(categories), 1) * 0.7)
    bar_gap = chart_height / max(len(categories), 1)

    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" style="font-family: 'DM Sans', Helvetica, Arial, sans-serif; max-width: 100%;">
  <!-- Background -->
  <rect width="{width}" height="{height}" fill="#fafaf8" rx="8"/>

  <!-- Title -->
  <text x="{margin_left}" y="30" font-size="14" font-weight="700" fill="#1a1a1a">{_escape_svg(title)}</text>
'''

    for i, (cat, val) in enumerate(zip(categories, values)):
        y = margin_top + i * bar_gap + (bar_gap - bar_height) / 2
        bar_w = (val / max_val) * chart_width if max_val > 0 else 0

        # Truncate long labels
        display_cat = cat[:28] + "..." if len(cat) > 28 else cat

        # Category label
        svg += f'  <text x="{margin_left - 10}" y="{y + bar_height / 2 + 5}" font-size="11" fill="#555" text-anchor="end">{_escape_svg(display_cat)}</text>\n'

        # Bar
        color_idx = COLORS[i % len(COLORS)]
        svg += f'  <rect x="{margin_left}" y="{y}" width="{bar_w:.1f}" height="{bar_height}" fill="{color_idx}" rx="3" opacity="0.85"/>\n'

        # Value label
        val_display = f"{val:,.1f}" if val != int(val) else f"{int(val):,}"
        svg += f'  <text x="{margin_left + bar_w + 8}" y="{y + bar_height / 2 + 5}" font-size="11" font-weight="600" fill="#333">{val_display}</text>\n'

    # Axis line
    svg += f'  <line x1="{margin_left}" y1="{margin_top - 5}" x2="{margin_left}" y2="{margin_top + len(categories) * bar_gap}" stroke="#ddd" stroke-width="1"/>\n'

    if value_label:
        svg += f'  <text x="{width - margin_right}" y="{height - 8}" font-size="10" fill="#999" text-anchor="end">{_escape_svg(value_label)}</text>\n'

    svg += '</svg>'
    return svg


def generate_donut_chart_svg(
    title: str,
    categories: list[str],
    values: list[float],
    width: int = 400,
    height: int = 350,
) -> str:
    """Generate an SVG donut chart."""
    if not values or sum(values) == 0:
        return ""

    cx, cy = width / 2, height / 2 + 10
    outer_r = min(width, height) / 2 - 60
    inner_r = outer_r * 0.55
    total = sum(values)

    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" style="font-family: 'DM Sans', Helvetica, Arial, sans-serif; max-width: 100%;">
  <rect width="{width}" height="{height}" fill="#fafaf8" rx="8"/>
  <text x="{width/2}" y="28" font-size="14" font-weight="700" fill="#1a1a1a" text-anchor="middle">{_escape_svg(title)}</text>
'''

    angle = -90  # Start at top
    for i, (cat, val) in enumerate(zip(categories, values)):
        if val <= 0:
            continue
        sweep = (val / total) * 360
        color = COLORS[i % len(COLORS)]

        # Calculate arc
        start_rad = math.radians(angle)
        end_rad = math.radians(angle + sweep)

        x1_o = cx + outer_r * math.cos(start_rad)
        y1_o = cy + outer_r * math.sin(start_rad)
        x2_o = cx + outer_r * math.cos(end_rad)
        y2_o = cy + outer_r * math.sin(end_rad)

        x1_i = cx + inner_r * math.cos(end_rad)
        y1_i = cy + inner_r * math.sin(end_rad)
        x2_i = cx + inner_r * math.cos(start_rad)
        y2_i = cy + inner_r * math.sin(start_rad)

        large_arc = 1 if sweep > 180 else 0

        path = f"M {x1_o:.1f} {y1_o:.1f} "
        path += f"A {outer_r:.1f} {outer_r:.1f} 0 {large_arc} 1 {x2_o:.1f} {y2_o:.1f} "
        path += f"L {x1_i:.1f} {y1_i:.1f} "
        path += f"A {inner_r:.1f} {inner_r:.1f} 0 {large_arc} 0 {x2_i:.1f} {y2_i:.1f} Z"

        svg += f'  <path d="{path}" fill="{color}" opacity="0.85"/>\n'

        angle += sweep

    # Legend
    legend_y = height - 35
    legend_x = 20
    items_per_row = 3
    for i, (cat, val) in enumerate(zip(categories, values)):
        if val <= 0:
            continue
        col = i % items_per_row
        row = i // items_per_row
        lx = legend_x + col * (width / items_per_row)
        ly = legend_y + row * 18
        pct = (val / total * 100) if total > 0 else 0
        display_cat = cat[:18] + ".." if len(cat) > 18 else cat
        color = COLORS[i % len(COLORS)]
        svg += f'  <rect x="{lx}" y="{ly - 8}" width="10" height="10" fill="{color}" rx="2"/>\n'
        svg += f'  <text x="{lx + 14}" y="{ly}" font-size="10" fill="#555">{_escape_svg(display_cat)} ({pct:.0f}%)</text>\n'

    # Center text
    svg += f'  <text x="{cx}" y="{cy - 5}" font-size="22" font-weight="700" fill="#1a1a1a" text-anchor="middle">{total:,.0f}</text>\n'
    svg += f'  <text x="{cx}" y="{cy + 15}" font-size="10" fill="#999" text-anchor="middle">Total</text>\n'

    svg += '</svg>'
    return svg


def generate_charts_from_content(content: str, max_charts: int = 4) -> list[dict]:
    """
    Analyze report content and generate appropriate SVG charts.

    Returns list of dicts with:
    - svg: str (SVG markup)
    - title: str
    - insert_after: str (heading text to insert chart after)
    """
    tables = extract_tables_from_markdown(content)
    charts = []

    for table in tables[:max_charts]:
        series_list = extract_numeric_data(table)
        if not series_list:
            continue

        series = series_list[0]  # Use first numeric column
        categories = [v[0] for v in series['values']]
        values = [v[1] for v in series['values']]

        title = table['context'] or series['label'] or "Data Overview"

        # Choose chart type based on data
        if len(categories) <= 6 and all(v > 0 for v in values):
            # Donut chart for small datasets with all positive values
            svg = generate_donut_chart_svg(title, categories, values)
        else:
            # Bar chart for larger datasets or mixed values
            svg = generate_bar_chart_svg(
                title, categories, values,
                value_label=series['label'],
            )

        if svg:
            charts.append({
                'svg': svg,
                'title': title,
                'insert_after': table['context'],
            })

    return charts


def _escape_svg(text: str) -> str:
    """Escape text for SVG XML."""
    return (text
            .replace('&', '&amp;')
            .replace('<', '&lt;')
            .replace('>', '&gt;')
            .replace('"', '&quot;')
            .replace("'", '&#39;'))
