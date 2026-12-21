from __future__ import annotations

import json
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
DATASET_PATH = ROOT / "content" / "syllabus" / "video-ready-syllabus.v1.json"
OUTPUT_DIR = ROOT / "docs" / "syllabus-levels"

NAVY = "17365D"
PALE_BLUE = "EAF2F8"
LIGHT_GRAY = "D9D9D9"
MID_GRAY = "666666"
BLACK = RGBColor(0, 0, 0)
BODY = RGBColor(35, 35, 35)


def clean_heading(text: str) -> str:
    text = re.sub(r"[^A-Za-z0-9 ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=100, start=120, bottom=100, end=120) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for name, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{name}"))
        if node is None:
            node = OxmlElement(f"w:{name}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table) -> None:
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        node = borders.find(qn(f"w:{edge}"))
        if node is None:
            node = OxmlElement(f"w:{edge}")
            borders.append(node)
        node.set(qn("w:val"), "single")
        node.set(qn("w:sz"), "5")
        node.set(qn("w:color"), LIGHT_GRAY)


def keep_row_together(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    tr_pr.append(cant_split)


def repeat_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def add_page_number(paragraph) -> None:
    run = paragraph.add_run()
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run._r.extend([fld_begin, instr, fld_end])


def remove_paragraph_borders(style_or_paragraph) -> None:
    p_pr = style_or_paragraph._element.get_or_add_pPr()
    p_bdr = p_pr.find(qn("w:pBdr"))
    if p_bdr is not None:
        p_pr.remove(p_bdr)


def set_repeat_table_header_and_widths(table, widths: list[float]) -> None:
    repeat_header(table.rows[0])
    for row in table.rows:
        keep_row_together(row)
        for index, cell in enumerate(row.cells):
            cell.width = Inches(widths[index])
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_margins(cell)


def style_table(table, widths: list[float], header_fill=NAVY) -> None:
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table)
    set_repeat_table_header_and_widths(table, widths)
    for index, row in enumerate(table.rows):
        if index == 0:
            for cell in row.cells:
                set_cell_shading(cell, header_fill)
                for paragraph in cell.paragraphs:
                    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    for run in paragraph.runs:
                        run.bold = True
                        run.font.color.rgb = RGBColor(255, 255, 255)
                        run.font.size = Pt(9.5)
        else:
            if index % 2 == 0:
                for cell in row.cells:
                    set_cell_shading(cell, PALE_BLUE)
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    paragraph.paragraph_format.space_after = Pt(2)
                    paragraph.paragraph_format.line_spacing = 1.05
                    for run in paragraph.runs:
                        run.font.size = Pt(9.5)
                        run.font.color.rgb = BODY


def set_cell_text(cell, text: str, bold=False, align=None) -> None:
    cell.text = ""
    paragraph = cell.paragraphs[0]
    if align is not None:
        paragraph.alignment = align
    run = paragraph.add_run(text)
    run.bold = bold


def add_topic_cell(cell, topics: list[dict]) -> None:
    cell.text = ""
    for index, topic in enumerate(topics):
        paragraph = cell.paragraphs[0] if index == 0 else cell.add_paragraph()
        paragraph.style = "List Bullet"
        paragraph.paragraph_format.left_indent = Inches(0.16)
        paragraph.paragraph_format.first_line_indent = Inches(-0.12)
        paragraph.paragraph_format.space_after = Pt(4)
        title_run = paragraph.add_run(topic["title"])
        title_run.bold = True
        title_run.font.size = Pt(9.5)
        paragraph.add_run("\n")
        id_run = paragraph.add_run(topic["topic_id"])
        id_run.font.size = Pt(8)
        id_run.font.color.rgb = RGBColor(95, 95, 95)


def configure_document(doc: Document, header_label: str) -> None:
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.72)
    section.bottom_margin = Inches(0.65)
    section.left_margin = Inches(0.78)
    section.right_margin = Inches(0.78)
    section.header_distance = Inches(0.3)
    section.footer_distance = Inches(0.3)
    section.different_first_page_header_footer = True

    normal = doc.styles["Normal"]
    normal.font.name = "Aptos"
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = BODY
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.08

    for style_name, size, before, after in (
        ("Title", 24, 0, 12),
        ("Subtitle", 13, 0, 18),
        ("Heading 1", 17, 14, 7),
        ("Heading 2", 13, 11, 5),
        ("Heading 3", 11, 8, 4),
    ):
        style = doc.styles[style_name]
        style.font.name = "Aptos Display" if style_name != "Normal" else "Aptos"
        style.font.size = Pt(size)
        style.font.color.rgb = BLACK
        style.font.bold = style_name != "Subtitle"
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True
    remove_paragraph_borders(doc.styles["Title"])

    header = section.header.paragraphs[0]
    header.text = header_label.upper()
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    for run in header.runs:
        run.font.name = "Aptos"
        run.font.size = Pt(8)
        run.font.color.rgb = RGBColor(90, 90, 90)

    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = footer.add_run(f"{header_label}   |   Page ")
    run.font.name = "Aptos"
    run.font.size = Pt(8)
    run.font.color.rgb = RGBColor(90, 90, 90)
    add_page_number(footer)


def add_title_block(doc: Document, title: str, subtitle: str) -> None:
    title_p = doc.add_paragraph(style="Title")
    title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_p.add_run(clean_heading(title))
    remove_paragraph_borders(title_p)
    subtitle_p = doc.add_paragraph(style="Subtitle")
    subtitle_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    subtitle_p.add_run(clean_heading(subtitle))


def add_bullet(doc: Document, text: str) -> None:
    paragraph = doc.add_paragraph(style="List Bullet")
    paragraph.paragraph_format.space_after = Pt(4)
    paragraph.add_run(text)


def add_overview(level: dict) -> None:
    return None


def build_level_document(dataset: dict, level: dict) -> Path:
    doc = Document()
    display = level["display_level"]
    display_title = display.replace("+", " Plus")
    configure_document(doc, f"Dallas Games {display_title} Video Syllabus")
    add_title_block(
        doc,
        f"Dallas Games {display_title} Video Syllabus",
        "Detailed grammar vocabulary and video assessment content",
    )

    intro = doc.add_paragraph()
    intro.add_run("Purpose  ").bold = True
    intro.add_run(
        f"This document isolates the complete {display} content inventory so curriculum editors can attach, "
        "review, and approve credited video segments without navigating the full eight-level syllabus."
    )

    metrics = doc.add_table(rows=2, cols=4)
    headers = ["CEFR position", "Units", "Grammar topics", "Vocabulary topics"]
    values = [
        level["cefr_position"],
        str(len(level["units"])),
        str(sum(len(unit["grammar_topics"]) for unit in level["units"])),
        str(sum(len(unit["vocabulary_topics"]) for unit in level["units"])),
    ]
    for index, text in enumerate(headers):
        set_cell_text(metrics.rows[0].cells[index], text, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)
    for index, text in enumerate(values):
        set_cell_text(metrics.rows[1].cells[index], text, align=WD_ALIGN_PARAGRAPH.CENTER)
    style_table(metrics, [2.3, 1.1, 1.55, 1.55])

    doc.add_heading("Level outcome", level=1)
    doc.add_paragraph(level["exit_outcome"])

    doc.add_heading("Video language and assessment", level=1)
    language = "Spanish" if level["instruction_language"] == "es" else "English"
    doc.add_paragraph(
        f"Video explanations and assessment prompts use {language}. English remains the target language in examples "
        "and learner production. Every topic can contain several credited videos, and every video can contain several segments."
    )
    add_bullet(doc, "Timestamps are proposed from captions, transcripts, or direct timecoded review and require human approval.")
    add_bullet(doc, "Every approved segment requires three questions: main idea, specific detail or language noticing, and application or transfer.")
    add_bullet(doc, "Each question records the evidence timestamp range, answer, feedback, and approval status.")
    add_bullet(doc, "Availability must be confirmed for embedding in Peru before approval and checked periodically after publication.")

    doc.add_heading("Module map", level=1)
    module_table = doc.add_table(rows=1, cols=3)
    for index, text in enumerate(["Module", "Units", "Focus"]):
        set_cell_text(module_table.rows[0].cells[index], text, bold=True)
    for module in level["modules"]:
        row = module_table.add_row()
        start, end = module["unit_range"]
        unit_range = str(start) if start == end else f"{start} to {end}"
        set_cell_text(row.cells[0], str(module["module_number"]), align=WD_ALIGN_PARAGRAPH.CENTER)
        set_cell_text(row.cells[1], unit_range, align=WD_ALIGN_PARAGRAPH.CENTER)
        set_cell_text(row.cells[2], module["title"])
    style_table(module_table, [0.85, 1.15, 4.5])

    for module in level["modules"]:
        doc.add_heading(f"Module {module['module_number']} {clean_heading(module['title'])}", level=1)
        start, end = module["unit_range"]
        module_units = [unit for unit in level["units"] if start <= unit["sequence"] <= end]
        for unit_index, unit in enumerate(module_units):
            if unit_index:
                spacer = doc.add_paragraph()
                spacer.paragraph_format.space_after = Pt(2)
            doc.add_heading(f"Unit {unit['sequence']} {clean_heading(unit['title'])}", level=2)
            source = doc.add_paragraph()
            source.paragraph_format.keep_with_next = True
            source.add_run("Source  ").bold = True
            source.add_run(f"{unit['source_book_title']}  {unit['source_unit_id']}")
            domains = doc.add_paragraph()
            domains.paragraph_format.keep_with_next = True
            domains.add_run("Domains  ").bold = True
            domains.add_run(", ".join(unit["topic_domains"]))
            can_do = doc.add_paragraph()
            can_do.paragraph_format.keep_with_next = True
            can_do.add_run("Communicative outcome  ").bold = True
            can_do.add_run(unit["communicative_can_do"])

            topics = doc.add_table(rows=1, cols=2)
            set_cell_text(topics.rows[0].cells[0], "Grammar video topics", bold=True)
            set_cell_text(topics.rows[0].cells[1], "Vocabulary video topics", bold=True)
            row = topics.add_row()
            add_topic_cell(row.cells[0], unit["grammar_topics"])
            add_topic_cell(row.cells[1], unit["vocabulary_topics"])
            style_table(topics, [3.25, 3.25])
            for topic in unit["vocabulary_topics"]:
                if topic.get("source_data_note"):
                    note = doc.add_paragraph()
                    note.add_run("Data note  ").bold = True
                    note.add_run(topic["source_data_note"])

    output = OUTPUT_DIR / f"Dallas-Games-{display.replace('+', '-Plus')}-Video-Syllabus.docx"
    doc.save(output)
    return output


def build_index_document(dataset: dict, level_files: list[Path]) -> Path:
    doc = Document()
    configure_document(doc, "Dallas Games Video Syllabus Index")
    add_title_block(
        doc,
        "Dallas Games Video Syllabus Index",
        "Guide to the level documents and ingestion structure",
    )
    doc.add_paragraph(
        "The video-ready syllabus is divided into eight level documents so editors can explore one stage at a time. "
        "The JSON dataset remains the canonical ingestion source; these Word documents are the review and planning view."
    )

    doc.add_heading("Collection overview", level=1)
    table = doc.add_table(rows=1, cols=5)
    for index, text in enumerate(["Level", "Units", "Grammar", "Vocabulary", "Document"]):
        set_cell_text(table.rows[0].cells[index], text, bold=True)
    file_by_level = {path.name.split("-")[2]: path for path in level_files}
    for level, path in zip(dataset["levels"], level_files):
        row = table.add_row()
        values = [
            level["display_level"],
            str(len(level["units"])),
            str(sum(len(unit["grammar_topics"]) for unit in level["units"])),
            str(sum(len(unit["vocabulary_topics"]) for unit in level["units"])),
            path.name,
        ]
        for index, text in enumerate(values):
            align = WD_ALIGN_PARAGRAPH.CENTER if index < 4 else WD_ALIGN_PARAGRAPH.LEFT
            set_cell_text(row.cells[index], text, align=align)
    style_table(table, [0.65, 0.65, 0.8, 0.9, 3.5])

    doc.add_heading("Shared ingestion model", level=1)
    add_bullet(doc, "A grammar or vocabulary topic may contain multiple credited source videos.")
    add_bullet(doc, "A source video may contain multiple approved segments and may support more than one topic.")
    add_bullet(doc, "Each approved segment includes start and end seconds, transcript evidence, a match rationale, confidence, and reviewer status.")
    add_bullet(doc, "Each segment requires three approved questions covering comprehension, language noticing, and transfer.")

    doc.add_heading("Language policy", level=1)
    doc.add_paragraph("A1 and A1 Plus use Spanish explanations and assessment prompts. A2 through B2 Plus use English.")

    doc.add_heading("Peru learner baseline", level=1)
    doc.add_paragraph(
        "Learners under 14 require verified parent or guardian consent before account data is processed. Learners aged 14 "
        "to 17 receive a clear age-appropriate privacy notice and consent flow. Only the minimum account data needed for "
        "the learning path should be retained."
    )

    doc.add_heading("Editorial workflow", level=1)
    for text in (
        "Submit raw YouTube TikTok or Instagram links.",
        "Extract permitted metadata creator credit transcript evidence and availability.",
        "Match one or more segments to syllabus topic identifiers.",
        "Generate three questions for each proposed segment.",
        "Preview and approve revise or reject the segment and questions.",
        "Publish only records that are available and embeddable in Peru.",
    ):
        add_bullet(doc, text)

    output = OUTPUT_DIR / "Dallas-Games-Video-Syllabus-Index.docx"
    doc.save(output)
    return output


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    dataset = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    level_files = [build_level_document(dataset, level) for level in dataset["levels"]]
    index_file = build_index_document(dataset, level_files)
    for path in [index_file, *level_files]:
        print(path)


if __name__ == "__main__":
    main()
