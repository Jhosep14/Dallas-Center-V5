from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import date
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
GAMES = ROOT / "content" / "games"
CATALOG = ROOT / "content" / "vocabulary-catalog.json"
OUTPUT_DIR = ROOT / "content" / "syllabus"
OUTPUT = OUTPUT_DIR / "video-ready-syllabus.v1.json"
SCHEMA_OUTPUT = OUTPUT_DIR / "video-ready-syllabus.schema.json"
READABLE_OUTPUT = ROOT / "docs" / "VIDEO-READY-DETAILED-SYLLABUS.md"


LEVELS = [
    ("a1", "A1", "A1 criterion", "es"),
    ("a1-plus", "A1+", "Strong A1 with emerging A2 features", "es"),
    ("a2", "A2", "A2 criterion", "en"),
    ("a2-plus", "A2+", "Strong A2 with emerging B1 features", "en"),
    ("b1", "B1", "B1 criterion", "en"),
    ("b1-plus", "B1+", "Strong B1 with emerging B2 features", "en"),
    ("b2", "B2", "B2 criterion", "en"),
    ("b2-plus", "B2+", "Strong B2 with emerging C1 features", "en"),
]


MODULES = {
    "a1": [
        (1, "Identity and place", 1, 3),
        (2, "Everyday life", 4, 6),
        (3, "People and movement", 7, 9),
        (4, "Health and personal history", 10, 12),
    ],
    "a1-plus": [
        (1, "School and identity", 1, 3),
        (2, "Routines, home and technology", 4, 6),
        (3, "Shopping, sport and work", 7, 9),
        (4, "Nature and travel", 10, 11),
    ],
    "a2": [
        (1, "Identity, relationships and routine", 1, 3),
        (2, "Homes, places and holidays", 4, 6),
        (3, "Objects, stories and services", 7, 9),
        (4, "Skills, weather and plans", 10, 12),
    ],
    "a2-plus": [
        (1, "People, routine and home", 1, 3),
        (2, "Activity, travel and work", 4, 6),
        (3, "Food, nature and society", 7, 9),
        (4, "Shopping, invention and consequence", 10, 11),
    ],
    "b1": [
        (1, "Lifestyle, leisure and food", 1, 3),
        (2, "Media, environment and travel", 4, 6),
        (3, "Work, sport and education", 7, 9),
        (4, "Health, home and technology", 10, 12),
    ],
    "b1-plus": [
        (1, "Identity, travel and place", 1, 3),
        (2, "Food, education and technology", 4, 6),
        (3, "Sport, arts and public life", 7, 9),
        (4, "Shopping, money and reflection", 10, 10),
    ],
    "b2": [
        (1, "Lifestyle, performance and change", 1, 3),
        (2, "Narrative, work and relationships", 4, 6),
        (3, "Consumer life, travel and uncertainty", 7, 9),
        (4, "Society, environment and wellbeing", 10, 12),
    ],
    "b2-plus": [
        (1, "Communication, mobility and mind", 1, 3),
        (2, "Science, society and place", 4, 6),
        (3, "Advertising, cities and risk", 7, 8),
        (4, "Careers, language and culture", 9, 10),
    ],
}


EXIT_OUTCOMES = {
    "a1": "Can handle basic personal and concrete communication with support using very short phrases and simple sentences.",
    "a1-plus": "Consolidates A1 and begins short connected communication about immediate needs and familiar experiences.",
    "a2": "Can manage routine exchanges and produce simple connected messages on familiar, concrete topics.",
    "a2-plus": "Consolidates A2 and begins independent connected language, short explanations, and supported collaboration.",
    "b1": "Can deal with most familiar situations, produce connected language, and support a viewpoint with simple reasons.",
    "b1-plus": "Consolidates B1 and develops explanation, comparison, negotiation, and argument across familiar topics.",
    "b2": "Can understand and produce clear, detailed language, sustain viewpoints, and respond to contrasting perspectives.",
    "b2-plus": "Consolidates B2 and begins flexible synthesis, mediation, nuance, and register control without claiming C1 attainment.",
}


CAN_DO_TEMPLATES = {
    "a1": "Identify and exchange basic information about {topic} using short, supported phrases.",
    "a1-plus": "Describe and ask simple questions about {topic} using short connected sentences.",
    "a2": "Manage a routine exchange and give a short connected description about {topic}.",
    "a2-plus": "Explain experiences, plans, and simple reasons connected with {topic}.",
    "b1": "Discuss {topic}, narrate relevant experiences, and support a simple viewpoint.",
    "b1-plus": "Compare options, explain consequences, and negotiate a response concerning {topic}.",
    "b2": "Analyse information about {topic}, sustain a viewpoint, and respond to contrasting perspectives.",
    "b2-plus": "Synthesise and evaluate perspectives on {topic}, adjusting register and mediating key information.",
}


VIDEO_ROLES = [
    "introduction",
    "explanation",
    "worked_example",
    "pronunciation",
    "common_error",
    "practice",
    "review",
]


def slug(value: str) -> str:
    value = value.lower().replace("+", "-plus")
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")
    return value


def title_from_topic(value: str) -> str:
    return value.strip().rstrip(".").capitalize()


def walk(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from walk(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk(child)


def load_catalog():
    return json.loads(CATALOG.read_text(encoding="utf-8"))


def instruction_label(code: str) -> str:
    return "Spanish" if code == "es" else "English"


def grammar_object(level_key: str, unit_no: int, focus: str, language: str) -> dict:
    return {
        "topic_id": f"{level_key}.u{unit_no:02d}.grammar.{slug(focus)}",
        "title": focus,
        "learning_objective": (
            f"Recognise the meaning and form of {focus}, then produce it accurately in a contextualised example."
        ),
        "instruction_language": language,
        "recommended_video_roles": ["explanation", "worked_example", "common_error", "practice"],
        "recommended_video_count": {"minimum": 1, "preferred": 2},
        "videos": [],
    }


def vocabulary_object(
    level_key: str,
    unit_no: int,
    category: str,
    language: str,
    examples: list[str],
    data_note: str | None = None,
) -> dict:
    objective = "Understand, pronounce, retrieve, and use high-value items"
    if level_key in {"b1", "b1-plus", "b2", "b2-plus"}:
        objective += ", including relevant collocations, word families, and register choices"
    result = {
        "topic_id": f"{level_key}.u{unit_no:02d}.vocabulary.{slug(category)}",
        "title": category,
        "learning_objective": f"{objective}, connected with {category.lower()}.",
        "instruction_language": language,
        "example_lexis": examples[:12],
        "recommended_video_roles": ["introduction", "pronunciation", "worked_example", "practice", "review"],
        "recommended_video_count": {"minimum": 1, "preferred": 2},
        "videos": [],
    }
    if data_note:
        result["source_data_note"] = data_note
    return result


def get_units(level_key: str, display_level: str, language: str, catalog: dict) -> list[dict]:
    grammar_path = GAMES / level_key / "the-grammar.json"
    grammar_data = json.loads(grammar_path.read_text(encoding="utf-8"))
    source_book_id = grammar_data["source_book_id"]
    source_book_title = grammar_data["source_book_title"]

    unit_info: dict[int, dict] = {}
    grammar_by_unit: dict[int, set[str]] = defaultdict(set)
    for block in grammar_data["blocks"]:
        for item in block["sets"]:
            units = item.get("progression_units", [])
            sources = item.get("source_unit_ids", [])
            for unit_no in units:
                source = next(
                    (s for s in sources if re.search(rf"(?:unit-|u){unit_no:02d}(?:$|\D)", s)),
                    sources[0] if sources else f"{source_book_id}-unit-{unit_no:02d}",
                )
                unit_info.setdefault(
                    unit_no,
                    {
                        "source_unit_id": source,
                        "unit_topic": item.get("unit_topic", "general communication"),
                    },
                )
                grammar_by_unit[unit_no].add(item["grammar_focus"])

    title_by_unit: dict[int, str] = {}
    vocabulary_by_unit: dict[int, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    level_catalog_name = display_level
    for term in catalog["terms"]:
        if term.get("level") != level_catalog_name:
            continue
        unit_no = int(term["progression_unit"])
        title_by_unit[unit_no] = term.get("unit_title") or title_from_topic(term["unit_topic"])
        category = term.get("section") or title_from_topic(term["unit_topic"])
        if category in {"A ...", "An ...", "Some ..."}:
            category = "Everyday objects and possessions"
        vocabulary_by_unit[unit_no][category].add(term.get("english", ""))

    deep_path = GAMES / level_key / "deep-vocabulary.json"
    deep_data = json.loads(deep_path.read_text(encoding="utf-8"))
    for block in deep_data.get("blocks", []):
        for item in block.get("sets", []):
            default_units = item.get("progression_units", [])
            for question in item.get("questions", []):
                category = question.get("semantic_category", "").strip()
                if not category or category in {"A ...", "An ...", "Some ..."}:
                    continue
                match = re.search(r"-u(\d{2})-", question.get("term_id", ""))
                units = [int(match.group(1))] if match else default_units[:1]
                for unit_no in units:
                    vocabulary_by_unit[unit_no][category].add(question.get("prompt", ""))

    units = []
    for unit_no in sorted(unit_info):
        info = unit_info[unit_no]
        module_number, module_title = next(
            (number, title)
            for number, title, start, end in MODULES[level_key]
            if start <= unit_no <= end
        )
        unit_topic = info["unit_topic"]
        categories = vocabulary_by_unit.get(unit_no, {})
        if not categories:
            categories = {
                title_from_topic(part): set()
                for part in unit_topic.split(",")
                if part.strip()
            }
        data_note = None
        if level_key == "a2" and unit_no == 7:
            data_note = (
                "The source vocabulary catalog used placeholder section labels; this syllabus replaces them with "
                "the usable category 'Everyday objects and possessions'. Human lexical review remains required."
            )
        units.append(
            {
                "unit_id": f"{level_key}.u{unit_no:02d}",
                "sequence": unit_no,
                "module_number": module_number,
                "module_title": module_title,
                "source_book_id": source_book_id,
                "source_book_title": source_book_title,
                "source_unit_id": info["source_unit_id"],
                "title": title_by_unit.get(unit_no, title_from_topic(unit_topic)),
                "topic_domains": [part.strip() for part in unit_topic.split(",")],
                "communicative_can_do": CAN_DO_TEMPLATES[level_key].format(topic=unit_topic),
                "grammar_topics": [
                    grammar_object(level_key, unit_no, focus, language)
                    for focus in sorted(grammar_by_unit[unit_no])
                ],
                "vocabulary_topics": [
                    vocabulary_object(
                        level_key,
                        unit_no,
                        category,
                        language,
                        sorted(example for example in examples if example),
                        data_note if category == "Everyday objects and possessions" else None,
                    )
                    for category, examples in sorted(categories.items())
                ],
                "integrated_video_outcome": (
                    "After completing the approved video segments, the learner demonstrates comprehension, notices "
                    "the target language, and applies it in a short contextualised response."
                ),
            }
        )
    return units


def build_dataset() -> dict:
    catalog = load_catalog()
    levels = []
    for level_key, display_level, cefr_position, language in LEVELS:
        units = get_units(level_key, display_level, language, catalog)
        levels.append(
            {
                "level_id": level_key,
                "display_level": display_level,
                "cefr_position": cefr_position,
                "instruction_language": language,
                "instruction_language_label": instruction_label(language),
                "exit_outcome": EXIT_OUTCOMES[level_key],
                "modules": [
                    {
                        "module_number": number,
                        "title": title,
                        "unit_range": [start, end],
                    }
                    for number, title, start, end in MODULES[level_key]
                ],
                "units": units,
            }
        )

    return {
        "schema_version": "1.0.0",
        "dataset_id": "dallas-games-video-ready-syllabus",
        "title": "Dallas Games Video-Ready CEFR-Aligned English Syllabus",
        "generated_on": date.today().isoformat(),
        "market": "PE",
        "scope": "A1 through B2+; plus stages are internal consolidation bands.",
        "language_policy": {
            "a1_and_a1_plus": "Spanish instruction with English target-language examples",
            "a2_through_b2_plus": "English instruction",
        },
        "minor_data_policy": {
            "jurisdiction": "Peru",
            "under_14": "Parent or guardian verification and consent required before account data is processed.",
            "age_14_to_17": "Learner consent may be collected using clear, age-appropriate language.",
            "data_minimisation": True,
            "legal_reference": "Peru Law 29733 and Article 25 of Supreme Decree 016-2024-JUS",
        },
        "video_ingestion_policy": {
            "delivery": "Official platform embeds only; do not re-host third-party audiovisual files.",
            "supported_providers": ["youtube", "tiktok", "instagram"],
            "multiple_videos_per_topic": True,
            "multiple_segments_per_video": True,
            "one_segment_may_support_multiple_topics": True,
            "availability_market": "PE",
            "required_credit_fields": [
                "creator_name",
                "creator_profile_url",
                "source_url",
                "platform",
            ],
            "timestamp_workflow": {
                "methods_in_priority_order": [
                    "creator_captions",
                    "platform_transcript",
                    "authorised_transcript",
                    "direct_timecoded_review",
                ],
                "automatic_suggestion": True,
                "human_approval_required": True,
                "context_padding_seconds": 1.5,
                "inaccessible_content_action": "flag_without_guessing",
            },
            "availability_checks": {
                "at_ingestion": True,
                "before_approval": True,
                "periodic_after_publication": True,
                "states": [
                    "pending_check",
                    "available",
                    "not_embeddable",
                    "private",
                    "removed",
                    "age_restricted",
                    "region_blocked",
                    "unknown",
                ],
            },
        },
        "segment_assessment_policy": {
            "questions_required_per_segment": 3,
            "question_language": {
                "a1": "es",
                "a1-plus": "es",
                "a2": "en",
                "a2-plus": "en",
                "b1": "en",
                "b1-plus": "en",
                "b2": "en",
                "b2-plus": "en",
            },
            "required_question_roles": [
                "gist_or_main_idea",
                "specific_detail_or_language_noticing",
                "application_or_transfer",
            ],
            "rules": [
                "Every question must be answerable from the approved segment or from an explicitly signalled transfer task.",
                "Each question records the evidence timestamp range used to validate its answer.",
                "Distractors must be plausible but not contradicted ambiguously by the video.",
                "Automatic questions remain pending until a reviewer watches the segment and approves them.",
            ],
        },
        "video_roles": VIDEO_ROLES,
        "levels": levels,
    }


def build_schema() -> dict:
    question = {
        "type": "object",
        "required": [
            "question_id",
            "role",
            "prompt",
            "question_type",
            "correct_answer",
            "evidence_start_seconds",
            "evidence_end_seconds",
            "approval_status",
        ],
        "properties": {
            "question_id": {"type": "string"},
            "role": {
                "enum": [
                    "gist_or_main_idea",
                    "specific_detail_or_language_noticing",
                    "application_or_transfer",
                ]
            },
            "prompt": {"type": "string"},
            "question_type": {
                "enum": ["multiple_choice", "true_false", "short_answer", "ordering", "matching"]
            },
            "options": {"type": "array", "items": {"type": "string"}},
            "correct_answer": {},
            "evidence_start_seconds": {"type": "number", "minimum": 0},
            "evidence_end_seconds": {"type": "number", "minimum": 0},
            "feedback": {"type": "string"},
            "approval_status": {"enum": ["pending", "approved", "rejected", "needs_revision"]},
        },
        "additionalProperties": True,
    }
    segment = {
        "type": "object",
        "required": [
            "segment_id",
            "start_seconds",
            "end_seconds",
            "timestamp_method",
            "confidence",
            "approval_status",
            "assessment_questions",
        ],
        "properties": {
            "segment_id": {"type": "string"},
            "start_seconds": {"type": "number", "minimum": 0},
            "end_seconds": {"type": "number", "exclusiveMinimum": 0},
            "timestamp_method": {
                "enum": [
                    "creator_captions",
                    "platform_transcript",
                    "authorised_transcript",
                    "direct_timecoded_review",
                ]
            },
            "transcript_excerpt": {"type": "string"},
            "topic_match_reason": {"type": "string"},
            "confidence": {"type": "number", "minimum": 0, "maximum": 1},
            "approval_status": {"enum": ["pending", "approved", "rejected", "needs_revision"]},
            "assessment_questions": {"type": "array", "items": question},
        },
        "additionalProperties": True,
    }
    video = {
        "type": "object",
        "required": [
            "video_id",
            "platform",
            "source_url",
            "creator_name",
            "creator_profile_url",
            "availability",
            "segments",
        ],
        "properties": {
            "video_id": {"type": "string"},
            "platform": {"enum": ["youtube", "tiktok", "instagram"]},
            "platform_video_id": {"type": "string"},
            "source_url": {"type": "string", "format": "uri"},
            "embed_url": {"type": "string", "format": "uri"},
            "title": {"type": "string"},
            "creator_name": {"type": "string"},
            "creator_profile_url": {"type": "string", "format": "uri"},
            "thumbnail_url": {"type": "string", "format": "uri"},
            "duration_seconds": {"type": "number", "minimum": 0},
            "language": {"type": "string"},
            "role": {"enum": VIDEO_ROLES},
            "credit_text": {"type": "string"},
            "availability": {
                "type": "object",
                "required": ["status", "market", "embeddable", "checked_at"],
                "properties": {
                    "status": {
                        "enum": [
                            "pending_check",
                            "available",
                            "not_embeddable",
                            "private",
                            "removed",
                            "age_restricted",
                            "region_blocked",
                            "unknown",
                        ]
                    },
                    "market": {"const": "PE"},
                    "embeddable": {"type": "boolean"},
                    "checked_at": {"type": "string", "format": "date-time"},
                    "next_check_at": {"type": "string", "format": "date-time"},
                },
                "additionalProperties": True,
            },
            "segments": {"type": "array", "items": segment},
        },
        "additionalProperties": True,
    }
    topic = {
        "type": "object",
        "required": ["topic_id", "title", "learning_objective", "instruction_language", "videos"],
        "properties": {
            "topic_id": {"type": "string"},
            "title": {"type": "string"},
            "learning_objective": {"type": "string"},
            "instruction_language": {"enum": ["es", "en"]},
            "example_lexis": {"type": "array", "items": {"type": "string"}},
            "recommended_video_roles": {"type": "array", "items": {"enum": VIDEO_ROLES}},
            "recommended_video_count": {"type": "object"},
            "videos": {"type": "array", "items": video},
        },
        "additionalProperties": True,
    }
    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "$id": "urn:dallas-games:schemas:video-ready-syllabus:1.0.0",
        "title": "Dallas Games video-ready syllabus",
        "type": "object",
        "required": ["schema_version", "dataset_id", "market", "levels"],
        "properties": {
            "schema_version": {"type": "string"},
            "dataset_id": {"type": "string"},
            "market": {"const": "PE"},
            "levels": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["level_id", "display_level", "instruction_language", "units"],
                    "properties": {
                        "level_id": {"type": "string"},
                        "display_level": {"type": "string"},
                        "instruction_language": {"enum": ["es", "en"]},
                        "units": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "required": [
                                    "unit_id",
                                    "sequence",
                                    "topic_domains",
                                    "grammar_topics",
                                    "vocabulary_topics",
                                ],
                                "properties": {
                                    "unit_id": {"type": "string"},
                                    "sequence": {"type": "integer", "minimum": 1},
                                    "grammar_topics": {"type": "array", "items": topic},
                                    "vocabulary_topics": {"type": "array", "items": topic},
                                },
                                "additionalProperties": True,
                            },
                        },
                    },
                    "additionalProperties": True,
                },
            },
        },
        "additionalProperties": True,
    }


def build_readable(dataset: dict) -> str:
    lines = [
        "# Dallas Games Video-Ready Detailed Syllabus",
        "",
        "This is the readable companion to `content/syllabus/video-ready-syllabus.v1.json`. The JSON is the canonical ingestion dataset.",
        "",
        "## Video and assessment model",
        "",
        "Each grammar or vocabulary topic can contain multiple credited videos. Each video can contain multiple timestamped segments. Every approved segment requires three approved questions: main idea, specific detail or language noticing, and application or transfer.",
        "",
        "A1 and A1+ instruction and assessment prompts are in Spanish. A2 through B2+ use English. For Peru, accounts under 14 require parent or guardian verification and consent.",
        "",
    ]
    total_grammar = 0
    total_vocabulary = 0
    for level in dataset["levels"]:
        grammar_count = sum(len(unit["grammar_topics"]) for unit in level["units"])
        vocabulary_count = sum(len(unit["vocabulary_topics"]) for unit in level["units"])
        total_grammar += grammar_count
        total_vocabulary += vocabulary_count
        lines.extend(
            [
                f"## {level['display_level']}",
                "",
                f"- CEFR position: {level['cefr_position']}",
                f"- Instruction language: {level['instruction_language_label']}",
                f"- Exit outcome: {level['exit_outcome']}",
                f"- Detailed inventory: {len(level['units'])} units, {grammar_count} grammar topics, {vocabulary_count} vocabulary topics",
                "",
            ]
        )
        for unit in level["units"]:
            lines.extend(
                [
                    f"### Unit {unit['sequence']}: {unit['title']}",
                    "",
                    f"**Module:** {unit['module_number']} — {unit['module_title']}",
                    "",
                    f"**Domains:** {', '.join(unit['topic_domains'])}",
                    "",
                    f"**Can-do:** {unit['communicative_can_do']}",
                    "",
                    "**Grammar video topics**",
                    "",
                ]
            )
            lines.extend(f"- {topic['title']}" for topic in unit["grammar_topics"])
            lines.extend(["", "**Vocabulary video topics**", ""])
            for topic in unit["vocabulary_topics"]:
                examples = topic.get("example_lexis", [])
                suffix = f" — examples: {', '.join(examples[:6])}" if examples else ""
                lines.append(f"- {topic['title']}{suffix}")
            lines.append("")
    lines.extend(
        [
            "## Dataset totals",
            "",
            f"- Levels: {len(dataset['levels'])}",
            f"- Units: {sum(len(level['units']) for level in dataset['levels'])}",
            f"- Grammar video topics: {total_grammar}",
            f"- Vocabulary video topics: {total_vocabulary}",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    dataset = build_dataset()
    OUTPUT.write_text(json.dumps(dataset, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    SCHEMA_OUTPUT.write_text(json.dumps(build_schema(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    READABLE_OUTPUT.write_text(build_readable(dataset), encoding="utf-8")
    print(f"Wrote {OUTPUT}")
    print(f"Wrote {SCHEMA_OUTPUT}")
    print(f"Wrote {READABLE_OUTPUT}")


if __name__ == "__main__":
    main()
