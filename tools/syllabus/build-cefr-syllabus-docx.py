from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "CEFR-SYLLABUS-REPORT-SOURCE.md"
OUTPUT = ROOT / "docs" / "Dallas-Games-CEFR-Aligned-English-Syllabus.docx"

NAVY = "17365D"
PALE_BLUE = "EAF2F8"
MID_BLUE = "5B9BD5"
LIGHT_GRAY = "D9D9D9"
TEXT = RGBColor(32, 32, 32)


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=90, start=110, bottom=90, end=110) -> None:
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for edge, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{edge}"))
        if node is None:
            node = OxmlElement(f"w:{edge}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table) -> None:
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.find(qn("w:tblBorders"))
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = borders.find(qn(f"w:{edge}"))
        if tag is None:
            tag = OxmlElement(f"w:{edge}")
            borders.append(tag)
        tag.set(qn("w:val"), "single")
        tag.set(qn("w:sz"), "4")
        tag.set(qn("w:space"), "0")
        tag.set(qn("w:color"), LIGHT_GRAY)


def repeat_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def set_repeat_table_heading(row) -> None:
    repeat_header(row)
    for cell in row.cells:
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def add_hyperlink(paragraph, text: str, url: str) -> None:
    part = paragraph.part
    rel_id = part.relate_to(
        url,
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
        is_external=True,
    )
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), rel_id)
    run = OxmlElement("w:r")
    r_pr = OxmlElement("w:rPr")
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "2E75B6")
    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    r_pr.append(color)
    r_pr.append(underline)
    text_node = OxmlElement("w:t")
    text_node.text = text
    run.append(r_pr)
    run.append(text_node)
    hyperlink.append(run)
    paragraph._p.append(hyperlink)


INLINE_RE = re.compile(r"(\[[^\]]+\]\(https?://[^)]+\)|`[^`]+`)")


def add_inline(paragraph, text: str, bold: bool = False) -> None:
    for part in INLINE_RE.split(text):
        if not part:
            continue
        link = re.fullmatch(r"\[([^\]]+)\]\((https?://[^)]+)\)", part)
        if link:
            add_hyperlink(paragraph, link.group(1), link.group(2))
        elif part.startswith("`") and part.endswith("`"):
            run = paragraph.add_run(part[1:-1])
            run.font.name = "Aptos Mono"
            run.font.size = Pt(9)
            run.font.color.rgb = TEXT
        else:
            run = paragraph.add_run(part)
            run.bold = bold
            run.font.color.rgb = TEXT


def add_page_field(paragraph, field_name: str) -> None:
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = field_name
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.extend([begin, instr, separate, end])


def configure_styles(doc: Document) -> None:
    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Aptos"
    normal.font.size = Pt(10.7)
    normal.font.color.rgb = TEXT
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.12

    title = styles["Title"]
    title.font.name = "Aptos Display"
    title.font.size = Pt(28)
    title.font.bold = True
    title.font.color.rgb = RGBColor(0, 0, 0)
    title.paragraph_format.space_after = Pt(16)
    title_p_pr = title.element.get_or_add_pPr()
    title_borders = title_p_pr.find(qn("w:pBdr"))
    if title_borders is not None:
        title_p_pr.remove(title_borders)

    for name, size, before, after in (
        ("Heading 1", 18, 14, 7),
        ("Heading 2", 14, 12, 6),
        ("Heading 3", 11.5, 10, 4),
    ):
        style = styles[name]
        style.font.name = "Aptos Display"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor(0, 0, 0)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True

    for name in ("List Bullet", "List Number"):
        style = styles[name]
        style.font.name = "Aptos"
        style.font.size = Pt(10.5)
        style.font.color.rgb = TEXT
        style.paragraph_format.space_after = Pt(3)


def configure_sections(doc: Document) -> None:
    for section in doc.sections:
        section.page_width = Inches(8.5)
        section.page_height = Inches(11)
        section.top_margin = Inches(0.72)
        section.bottom_margin = Inches(0.65)
        section.left_margin = Inches(0.72)
        section.right_margin = Inches(0.72)
        section.header_distance = Inches(0.28)
        section.footer_distance = Inches(0.28)


def clear_paragraph_borders(paragraph) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    borders = p_pr.find(qn("w:pBdr"))
    if borders is not None:
        p_pr.remove(borders)


def add_header_footer(doc: Document) -> None:
    section = doc.sections[0]
    section.different_first_page_header_footer = True
    header = section.header
    p = header.paragraphs[0]
    p.text = "DALLAS GAMES  |  ENGLISH CURRICULUM"
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    for run in p.runs:
        run.font.name = "Aptos"
        run.font.size = Pt(8)
        run.font.bold = True
        run.font.color.rgb = RGBColor(75, 75, 75)
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("PAGE ")
    run.font.size = Pt(8)
    run.font.color.rgb = RGBColor(90, 90, 90)
    add_page_field(p, "PAGE")
    p.add_run(" OF ")
    add_page_field(p, "NUMPAGES")


def add_cover(doc: Document) -> None:
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(76)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("DALLAS GAMES")
    run.font.name = "Aptos"
    run.font.size = Pt(11)
    run.font.bold = True
    run.font.color.rgb = RGBColor(55, 55, 55)

    p = doc.add_paragraph(style="Title")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run("Dallas Games CEFR Aligned English Syllabus")
    clear_paragraph_borders(p)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("Curriculum audit and eight stage course framework")
    run.font.name = "Aptos Display"
    run.font.size = Pt(15)
    run.font.color.rgb = RGBColor(55, 55, 55)

    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(150)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_inline(p, "Prepared for curriculum designers teachers content reviewers and product developers")
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    add_inline(p, "7 September 2026")

    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(40)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("A1 through B2 plus")
    run.font.size = Pt(11)
    run.font.bold = True
    run.font.color.rgb = RGBColor(23, 54, 93)

    doc.add_page_break()


def add_contents(doc: Document) -> None:
    doc.add_heading("Contents", level=1)
    items = [
        "Executive decision",
        "Scope and assumptions",
        "Research basis",
        "Dataset audit",
        "Framework alignment findings",
        "Syllabus architecture",
        "A1 through B2 plus level syllabi",
        "Assessment design",
        "Content and data model recommendations",
        "Implementation priorities",
        "Material limitations",
        "Source ledger",
    ]
    for number, item in enumerate(items, 1):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(0.25)
        p.paragraph_format.first_line_indent = Inches(-0.25)
        p.paragraph_format.space_after = Pt(2)
        add_inline(p, f"{number}.  {item}")
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    add_inline(
        p,
        "Use the Word navigation pane to move between sections. Each level section identifies the CEFR position, exit outcomes, extracted content, added communicative functions, and an integrated performance task.",
    )
    doc.add_page_break()


def parse_table(lines: list[str], index: int):
    header = [c.strip() for c in lines[index].strip().strip("|").split("|")]
    rows = []
    i = index + 2
    while i < len(lines) and lines[i].lstrip().startswith("|"):
        rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
        i += 1
    return header, rows, i


def table_widths(headers: list[str]) -> list[float]:
    n = len(headers)
    if n == 4 and headers[0] == "Module":
        return [1.0, 1.85, 2.0, 2.2]
    if n == 4 and headers[0] == "Internal stage":
        return [1.0, 2.65, 1.0, 1.0]
    if n == 4 and headers[0] == "Dallas stage":
        return [0.9, 1.3, 2.75, 2.05]
    if n == 4:
        return [1.05, 2.25, 1.0, 2.2]
    return [7.0 / n] * n


def add_table(doc: Document, headers: list[str], rows: list[list[str]]) -> None:
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    table.style = "Table Grid"
    widths = table_widths(headers)
    hdr = table.rows[0]
    set_repeat_table_heading(hdr)
    for j, value in enumerate(headers):
        cell = hdr.cells[j]
        cell.width = Inches(widths[j])
        set_cell_shading(cell, NAVY)
        set_cell_margins(cell)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(0)
        add_inline(p, value, bold=True)
        for run in p.runs:
            run.font.size = Pt(8.7)
            run.font.color.rgb = RGBColor(255, 255, 255)
    for i, row_values in enumerate(rows):
        cells = table.add_row().cells
        for j, value in enumerate(row_values):
            cells[j].width = Inches(widths[j])
            cells[j].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_margins(cells[j])
            if i % 2 == 1:
                set_cell_shading(cells[j], PALE_BLUE)
            p = cells[j].paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if j == 0 and len(value) < 24 else WD_ALIGN_PARAGRAPH.LEFT
            add_inline(p, value)
            for run in p.runs:
                run.font.size = Pt(8.6)
    set_table_borders(table)
    after = doc.add_paragraph()
    after.paragraph_format.space_after = Pt(2)


def add_heading(doc: Document, text: str, level: int) -> None:
    p = doc.add_heading(level=level)
    add_inline(p, text)
    if level == 1 and text != "A1 syllabus" and re.fullmatch(r"(?:A1|A1 plus|A2|A2 plus|B1|B1 plus|B2|B2 plus) syllabus", text):
        p.paragraph_format.page_break_before = True
    if text == "Syllabus architecture":
        p.paragraph_format.page_break_before = True


def build() -> None:
    source_lines = SOURCE.read_text(encoding="utf-8").splitlines()
    if not source_lines or not source_lines[0].startswith("# "):
        raise RuntimeError("The canonical report source is missing its title")

    doc = Document()
    configure_styles(doc)
    configure_sections(doc)
    add_header_footer(doc)
    add_cover(doc)
    add_contents(doc)

    lines = source_lines[6:]
    i = 0
    while i < len(lines):
        line = lines[i].rstrip()
        if not line:
            i += 1
            continue
        if line.startswith("## "):
            add_heading(doc, line[3:].strip(), 1)
            i += 1
            continue
        if line.startswith("### "):
            add_heading(doc, line[4:].strip(), 2)
            i += 1
            continue
        if line.startswith("#### "):
            add_heading(doc, line[5:].strip(), 3)
            i += 1
            continue
        if line.lstrip().startswith("|") and i + 1 < len(lines) and re.match(r"^\s*\|?\s*:?-+", lines[i + 1]):
            headers, rows, i = parse_table(lines, i)
            add_table(doc, headers, rows)
            continue
        if re.match(r"^\d+\.\s+", line):
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.28)
            p.paragraph_format.first_line_indent = Inches(-0.28)
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.keep_together = True
            add_inline(p, line)
            i += 1
            continue
        if line.startswith("- "):
            p = doc.add_paragraph(style="List Bullet")
            p.paragraph_format.keep_together = True
            add_inline(p, line[2:])
            i += 1
            continue

        paragraph_lines = [line]
        i += 1
        while i < len(lines):
            nxt = lines[i].rstrip()
            if not nxt:
                i += 1
                break
            if nxt.startswith(("## ", "### ", "#### ", "- ")) or re.match(r"^\d+\.\s+", nxt) or nxt.lstrip().startswith("|"):
                break
            paragraph_lines.append(nxt)
            i += 1
        p = doc.add_paragraph()
        add_inline(p, " ".join(paragraph_lines))
        if paragraph_lines[0].startswith("Each module follows five phases"):
            p.paragraph_format.keep_together = True

    configure_sections(doc)
    doc.core_properties.title = "Dallas Games CEFR Aligned English Syllabus"
    doc.core_properties.subject = "Curriculum audit and eight stage CEFR aligned course framework"
    doc.core_properties.author = "Dallas Games"
    doc.core_properties.keywords = "CEFR syllabus curriculum Cambridge English English Profile"
    doc.core_properties.comments = "Prepared from the Dallas Games extracted curriculum datasets and cited public frameworks"
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    build()
