from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import date
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
GAMES = ROOT / "content" / "games"
CATALOG = ROOT / "content" / "vocabulary-catalog.json"
BASE_SYLLABUS = ROOT / "content" / "syllabus" / "video-ready-syllabus.v1.json"
OUTPUT_JSON = ROOT / "content" / "syllabus" / "video-search-map.v1.json"
OUTPUT_DIR = ROOT / "docs" / "video-search-map"

LEVELS = [
    ("a1", "A1", "es"),
    ("a1-plus", "A1+", "es"),
    ("a2", "A2", "en"),
    ("a2-plus", "A2+", "en"),
    ("b1", "B1", "en"),
    ("b1-plus", "B1+", "en"),
    ("b2", "B2", "en"),
    ("b2-plus", "B2+", "en"),
]

FILE_LABELS = {
    "the-grammar": "grammar dataset",
    "vocabulary-catalog": "book-derived vocabulary catalog",
    "connections": "semantic-group game",
    "deep-vocabulary": "deep-vocabulary game",
    "hidden-words": "hidden-words game",
    "strands": "strands game",
    "wordle": "wordle game",
    "spelling-bee": "CEFR spelling supplement",
}

CATEGORY_RENAMES = {
    "A ...": "Everyday objects and possessions",
    "An ...": "Everyday objects and possessions",
    "Some ...": "Everyday objects and possessions",
}


def clean(value: object) -> str:
    if value is None:
        return ""
    return re.sub(r"\s+", " ", str(value)).strip()


def normalise_category(value: object) -> str:
    category = clean(value).strip(" .")
    return CATEGORY_RENAMES.get(category, category or "General vocabulary")


def unit_from_identifier(value: object) -> int | None:
    text = clean(value).lower()
    for pattern in (r"unit[-_ ]?0?(\d{1,2})(?:\D|$)", r"(?:^|[-_])u0?(\d{1,2})(?:[-_]|$)"):
        match = re.search(pattern, text)
        if match:
            return int(match.group(1))
    return None


def unit_for_term(term_id: object, source_ids: list[object], progression_units: list[int]) -> int | None:
    direct = unit_from_identifier(term_id)
    if direct:
        return direct
    source_units = [unit_from_identifier(item) for item in source_ids]
    source_units = [item for item in source_units if item]
    if len(set(source_units)) == 1:
        return source_units[0]
    if len(progression_units) == 1:
        return int(progression_units[0])
    return None


def add_vocab(
    storage: dict[int, dict[str, dict[str, object]]],
    unit: int | None,
    category: object,
    english: object,
    source: str,
    spanish: object = "",
) -> None:
    if not unit:
        return
    word = clean(english)
    if not word or len(word) > 90 or word.lower().startswith("topic:"):
        return
    letters_only = re.sub(r"[^A-Za-z]", "", word)
    if len(letters_only) > 3 and letters_only.isupper():
        return
    category_name = normalise_category(category)
    key = word.casefold()
    group = storage[unit][category_name]
    item = group["items"].setdefault(key, {"english": word, "spanish": "", "sources": set()})
    translation = clean(spanish)
    if translation and not item["spanish"]:
        item["spanish"] = translation
    item["sources"].add(FILE_LABELS.get(source, source))
    group["sources"].add(FILE_LABELS.get(source, source))


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def collect_grammar(level_key: str):
    data = read_json(GAMES / level_key / "the-grammar.json")
    targets: dict[int, dict[str, dict[str, object]]] = defaultdict(dict)
    contexts: dict[int, set[str]] = defaultdict(set)
    unit_meta: dict[int, dict[str, object]] = {}
    for block in data.get("blocks", []):
        for item in block.get("sets", []):
            for unit in item.get("progression_units", []):
                unit = int(unit)
                unit_meta.setdefault(
                    unit,
                    {
                        "source_book_id": data.get("source_book_id", ""),
                        "source_book_title": data.get("source_book_title", ""),
                        "source_unit_id": next(
                            (source for source in item.get("source_unit_ids", []) if unit_from_identifier(source) == unit),
                            item.get("source_unit_ids", [""])[0] if item.get("source_unit_ids") else "",
                        ),
                        "topic_domains": [clean(part) for part in clean(item.get("unit_topic")).split(",") if clean(part)],
                    },
                )
                focus = clean(item.get("grammar_focus"))
                if focus:
                    target = targets[unit].setdefault(
                        focus,
                        {"name": focus, "examples": [], "context_vocabulary": set()},
                    )
                    for question in item.get("questions", []):
                        sentence = clean(
                            question.get("sentence")
                            if question.get("is_valid")
                            else question.get("corrected_sentence")
                        )
                        if sentence and sentence not in target["examples"]:
                            target["examples"].append(sentence)
                    for word in item.get("approved_vocabulary_context", []):
                        word = clean(word)
                        if word:
                            target["context_vocabulary"].add(word)
                            contexts[unit].add(word)
    return data, targets, contexts, unit_meta


def collect_vocabulary(level_key: str, display_level: str, contexts: dict[int, set[str]]):
    storage: dict[int, dict[str, dict[str, object]]] = defaultdict(
        lambda: defaultdict(lambda: {"items": {}, "sources": set()})
    )
    level_wide: dict[str, dict[str, object]] = {}

    catalog = read_json(CATALOG)
    spanish_translations: set[str] = set()
    for term in catalog.get("terms", []):
        if term.get("level") != display_level:
            continue
        if clean(term.get("spanish")):
            spanish_translations.add(clean(term.get("spanish")).casefold())
        add_vocab(
            storage,
            int(term["progression_unit"]),
            term.get("section") or term.get("unit_topic"),
            term.get("english"),
            "vocabulary-catalog",
            term.get("spanish"),
        )

    for unit, words in contexts.items():
        for word in words:
            add_vocab(storage, unit, "Grammar-context vocabulary", word, "the-grammar")

    path = GAMES / level_key / "connections.json"
    if path.exists():
        data = read_json(path)
        for block in data.get("blocks", []):
            for item in block.get("sets", []):
                sources = item.get("source_unit_ids", [])
                units = item.get("progression_units", [])
                for group in item.get("groups", []):
                    for term in group.get("terms", []):
                        unit = unit_for_term(term.get("term_id"), sources, units)
                        add_vocab(storage, unit, group.get("category"), term.get("english"), "connections")

    path = GAMES / level_key / "deep-vocabulary.json"
    if path.exists():
        data = read_json(path)
        for block in data.get("blocks", []):
            for item in block.get("sets", []):
                sources = item.get("source_unit_ids", [])
                units = item.get("progression_units", [])
                for question in item.get("questions", []):
                    unit = unit_for_term(question.get("term_id"), sources, units)
                    add_vocab(
                        storage,
                        unit,
                        question.get("semantic_category") or question.get("semantic_subcategory"),
                        question.get("prompt"),
                        "deep-vocabulary",
                    )

    path = GAMES / level_key / "hidden-words.json"
    if path.exists():
        data = read_json(path)
        for block in data.get("blocks", []):
            for item in block.get("sets", []):
                sources = item.get("source_unit_ids", [])
                units = item.get("progression_units", [])
                pool = {clean(term.get("term_id")): term for term in item.get("word_pool", [])}
                claimed: set[str] = set()
                for topic in item.get("topics", []):
                    for term_id in topic.get("term_ids", []):
                        term = pool.get(clean(term_id), {})
                        claimed.add(clean(term_id))
                        unit = unit_for_term(term_id, sources, units)
                        add_vocab(storage, unit, topic.get("topic"), term.get("english"), "hidden-words")
                for term_id, term in pool.items():
                    if term_id in claimed:
                        continue
                    unit = unit_for_term(term_id, sources, units)
                    add_vocab(storage, unit, "General vocabulary", term.get("english"), "hidden-words")

    path = GAMES / level_key / "strands.json"
    if path.exists():
        data = read_json(path)
        for block in data.get("blocks", []):
            for item in block.get("sets", []):
                sources = item.get("source_unit_ids", [])
                units = item.get("progression_units", [])
                for term in item.get("paths", []):
                    unit = unit_for_term(term.get("term_id"), sources, units)
                    add_vocab(storage, unit, item.get("theme"), term.get("answer"), "strands")

    path = GAMES / level_key / "wordle.json"
    if path.exists():
        data = read_json(path)
        for block in data.get("blocks", []):
            for item in block.get("sets", []):
                target = item.get("target", {})
                sources = item.get("source_unit_ids", [])
                units = item.get("progression_units", [])
                unit = unit_for_term(target.get("term_id"), sources, units)
                topic = next(
                    (clean(hint).split(":", 1)[1] for hint in item.get("hints", []) if clean(hint).lower().startswith("topic:")),
                    "General vocabulary",
                )
                add_vocab(storage, unit, topic, target.get("english"), "wordle")

    path = GAMES / level_key / "spelling-bee.json"
    if path.exists():
        data = read_json(path)
        for block in data.get("blocks", []):
            for item in block.get("sets", []):
                for term in item.get("targets", []):
                    word = clean(term.get("english"))
                    if not word:
                        continue
                    key = word.casefold()
                    entry = level_wide.setdefault(
                        key,
                        {
                            "english": word,
                            "part_of_speech": clean(term.get("part_of_speech")),
                            "cefr_level": clean(term.get("cefr_level")),
                            "source": FILE_LABELS["spelling-bee"],
                        },
                    )
                    if not entry["part_of_speech"]:
                        entry["part_of_speech"] = clean(term.get("part_of_speech"))

    result = {}
    for unit, categories in storage.items():
        groups = []
        for category, payload in sorted(categories.items(), key=lambda pair: pair[0].casefold()):
            items = []
            for item in sorted(payload["items"].values(), key=lambda value: value["english"].casefold()):
                if (
                    item["english"].casefold() in spanish_translations
                    and FILE_LABELS["vocabulary-catalog"] not in item["sources"]
                ):
                    continue
                items.append(
                    {
                        "english": item["english"],
                        **({"spanish": item["spanish"]} if item["spanish"] else {}),
                        "sources": sorted(item["sources"]),
                    }
                )
            if not items:
                continue
            groups.append(
                {
                    "category": category,
                    "items": items,
                    "sources": sorted(payload["sources"]),
                }
            )
        result[unit] = groups
    return result, sorted(level_wide.values(), key=lambda value: value["english"].casefold())


def search_phrase(kind: str, label: str, display_level: str, language: str) -> str:
    if language == "es":
        if kind == "grammar":
            return f'{label} inglés {display_level} explicación en español ejemplos'
        return f'{label} vocabulario inglés {display_level} español ejemplos'
    if kind == "grammar":
        return f'{label} English grammar {display_level} explanation examples'
    return f'{label} English vocabulary {display_level} examples pronunciation'


def choose_examples(focus: str, examples: list[str]) -> list[str]:
    candidates = list(dict.fromkeys(examples))
    lowered = focus.casefold()
    if "question word" in lowered or "open question" in lowered:
        wh_words = ("what ", "where ", "when ", "who ", "whose ", "which ", "why ", "how ")
        filtered = [example for example in candidates if example.endswith("?") and example.casefold().startswith(wh_words)]
        if filtered:
            candidates = filtered
    elif "yes/no" in lowered:
        auxiliaries = ("am ", "is ", "are ", "do ", "does ", "did ", "can ", "could ", "will ", "would ", "have ", "has ", "had ")
        filtered = [example for example in candidates if example.endswith("?") and example.casefold().startswith(auxiliaries)]
        if filtered:
            candidates = filtered
    elif "question" in lowered:
        filtered = [example for example in candidates if example.endswith("?")]
        if filtered:
            candidates = filtered
    candidates.sort(key=lambda sentence: (len(sentence.split()), len(sentence), sentence.casefold()))
    return candidates[:3]


def build_dataset() -> dict:
    base = read_json(BASE_SYLLABUS)
    base_levels = {level["level_id"]: level for level in base["levels"]}
    output_levels = []
    for level_key, display_level, language in LEVELS:
        grammar_data, grammar, contexts, unit_meta = collect_grammar(level_key)
        vocabulary, level_wide = collect_vocabulary(level_key, display_level, contexts)
        base_level = base_levels[level_key]
        base_units = {unit["sequence"]: unit for unit in base_level["units"]}
        modules = []
        for module in base_level["modules"]:
            start, end = module["unit_range"]
            units = []
            for number in range(start, end + 1):
                base_unit = base_units[number]
                meta = unit_meta[number]
                grammar_targets = []
                for target in sorted(grammar[number].values(), key=lambda value: value["name"].casefold()):
                    grammar_targets.append(
                        {
                            "name": target["name"],
                            "examples": choose_examples(target["name"], target["examples"]),
                            "context_vocabulary": sorted(target["context_vocabulary"], key=str.casefold),
                            "search_phrase": search_phrase("grammar", target["name"], display_level, language),
                        }
                    )
                vocabulary_groups = []
                for group in vocabulary.get(number, []):
                    vocabulary_groups.append(
                        {
                            **group,
                            "search_phrase": search_phrase("vocabulary", group["category"], display_level, language),
                        }
                    )
                units.append(
                    {
                        "unit_id": f"{level_key}.u{number:02d}",
                        "sequence": number,
                        "title": base_unit["title"],
                        "topic_domains": meta["topic_domains"],
                        "source_book_id": meta["source_book_id"],
                        "source_book_title": meta["source_book_title"],
                        "source_unit_id": meta["source_unit_id"],
                        "grammar_targets": grammar_targets,
                        "vocabulary_groups": vocabulary_groups,
                    }
                )
            modules.append(
                {
                    "module_number": module["module_number"],
                    "title": module["title"],
                    "unit_range": module["unit_range"],
                    "units": units,
                }
            )
        output_levels.append(
            {
                "level_id": level_key,
                "display_level": display_level,
                "instruction_language": language,
                "cefr_position": base_level["cefr_position"],
                "modules": modules,
                "level_wide_cefr_spelling_supplement": level_wide,
            }
        )
    return {
        "schema_version": "1.0.0",
        "dataset_id": "dallas-games-video-search-map",
        "generated_on": date.today().isoformat(),
        "purpose": "Informal, content-only map for finding and approving videos against exact syllabus targets.",
        "canonical_video_dataset": "content/syllabus/video-ready-syllabus.v1.json",
        "alignment_logic": "docs/video-search-map/ALIGNMENT-LOGIC.md",
        "levels": output_levels,
    }


def format_vocab_items(items: list[dict], language: str) -> str:
    rendered = []
    for item in items:
        if language == "es" and item.get("spanish"):
            rendered.append(f"{item['english']} — {item['spanish']}")
        else:
            rendered.append(item["english"])
    return "; ".join(rendered)


def build_level_markdown(level: dict) -> str:
    display = level["display_level"]
    language = level["instruction_language"]
    lines = [
        f"# {display} — Video Search Content Map",
        "",
        f"Instruction/search support: {'Spanish' if language == 'es' else 'English'}",
        "",
    ]
    for module in level["modules"]:
        lines.extend([f"## Module {module['module_number']} — {module['title']}", ""])
        for unit in module["units"]:
            lines.extend(
                [
                    f"### Unit {unit['sequence']} — {unit['title']}",
                    "",
                    f"Topics: {', '.join(unit['topic_domains'])}",
                    "",
                    "#### Grammar",
                    "",
                ]
            )
            for target in unit["grammar_targets"]:
                lines.append(f"- {target['name']}")
                if target["examples"]:
                    lines.append(f"  - Examples: {' / '.join(target['examples'])}")
                lines.append(f"  - Search: `{target['search_phrase']}`")
            lines.extend(["", "#### Vocabulary", ""])
            for group in unit["vocabulary_groups"]:
                lines.append(f"- {group['category']}")
                lines.append(f"  - Items: {format_vocab_items(group['items'], language)}")
                lines.append(f"  - Search: `{group['search_phrase']}`")
            lines.append("")
    supplement = level["level_wide_cefr_spelling_supplement"]
    if supplement:
        lines.extend(
            [
                "## Level-wide CEFR spelling supplement",
                "",
                "; ".join(
                    f"{item['english']} ({item['part_of_speech']})" if item["part_of_speech"] else item["english"]
                    for item in supplement
                ),
                "",
            ]
        )
    return "\n".join(lines).rstrip() + "\n"


def build_index(dataset: dict) -> str:
    lines = [
        "# Video Search Content Maps",
        "",
        "| Level | Units | Grammar targets | Vocabulary groups | Unit-linked vocabulary items | Level-wide supplement |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for level in dataset["levels"]:
        units = [unit for module in level["modules"] for unit in module["units"]]
        grammar_count = sum(len(unit["grammar_targets"]) for unit in units)
        group_count = sum(len(unit["vocabulary_groups"]) for unit in units)
        item_count = sum(len(group["items"]) for unit in units for group in unit["vocabulary_groups"])
        supplement_count = len(level["level_wide_cefr_spelling_supplement"])
        filename = level["display_level"].replace("+", "-Plus") + ".md"
        lines.append(
            f"| [{level['display_level']}]({filename}) | {len(units)} | {grammar_count} | {group_count} | {item_count} | {supplement_count} |"
        )
    lines.extend(
        [
            "",
            "[Alignment and exam-readiness logic](ALIGNMENT-LOGIC.md)",
            "",
            "Canonical machine-readable map: `content/syllabus/video-search-map.v1.json`",
            "",
        ]
    )
    return "\n".join(lines)


def build_alignment_logic() -> str:
    return """# Alignment and Exam-Readiness Logic

## Status

- Source and exam references last checked: 7 September 2026.
- The level maps are an informal search catalogue, not an official exam syllabus.
- They catalogue the grammar and vocabulary currently present in the Dallas Games book-derived datasets and game banks.
- They do not claim that memorising the listed items guarantees any IELTS, TOEFL, or Cambridge result.

## Framework hierarchy

1. **CEFR Companion Volume (2020):** primary proficiency framework for reception, production, interaction, mediation, communicative language competence, and plus-level interpretation.
2. **English Profile:** Cambridge-led, learner-corpus-informed checks for the CEFR level at which English grammar forms, word meanings, phrases, phrasal verbs, and idioms are typically evidenced.
3. **Cambridge English Qualifications:** concrete language specifications, topics, vocabulary guidance, and four-skill task expectations at A2 Key, B1 Preliminary, and B2 First.
4. **IELTS and TOEFL iBT:** exam-readiness overlays for academic/general-purpose performance. They inform the later skills-and-task layer; they are not used as vocabulary lists and do not replace CEFR.
5. **Dallas Games source books and game datasets:** determine the current unit order and the exact searchable grammar/vocabulary inventory in these maps.

The official CEFR reference levels are A1, A2, B1, B2, C1, and C2. A1+, A2+, B1+, and B2+ are curriculum waypoints supported by plus-level descriptor practice; they are not new official CEFR levels, and B2+ does not equal C1.

## How the catalogue was built

- Grammar target names, contexts, and examples were extracted from `the-grammar.json` for every level and unit.
- Vocabulary was combined and deduplicated from the book-derived vocabulary catalogue plus unit-linked Connections, Deep Vocabulary, Hidden Words, Strands, and Wordle datasets.
- A2 through B2+ also include the existing level-wide spelling supplement as a separate list because those terms are CEFR-linked but are not reliably tied to one source unit.
- A1 and A1+ search wording requests Spanish explanations; A2 through B2+ search wording requests English explanations.
- A video is a content match only when its relevant timestamp teaches or demonstrates the named grammar target or a meaningful portion of the listed lexical set in the intended sense and level.

## What “full catalogue” means here

This is the full extractable catalogue of the **current local curriculum dataset**, not a universal finite list of everything a learner could encounter at a CEFR level. CEFR is descriptor-based, and Cambridge explicitly warns that its exam vocabulary lists are guides rather than exhaustive limits. Word meaning matters: the same written word can have different CEFR levels for different senses and uses.

## Exam-readiness coverage that must be added later

The content maps support language coverage. A complete exam pathway also needs a separate task-and-skills catalogue:

- timed reading for gist, detail, inference, reference, purpose, attitude, and text organisation;
- listening for main idea, detail, stance, implication, discourse organisation, and note-taking;
- speaking fluency, pronunciation, interaction, development, comparison, justification, and repair;
- writing task fulfilment, organisation, cohesion, grammatical range/accuracy, lexical range/precision, editing, and register;
- IELTS-specific Academic/General Training task types and public band descriptors;
- TOEFL iBT integrated academic reading/listening/speaking/writing tasks and current score-performance descriptors;
- Cambridge-specific paper formats and Use of English transformation, cloze, word-formation, and key-word-transformation practice where applicable;
- full-length timed mock tests and score calibration. Institutions set their own IELTS/TOEFL requirements, so there is no single universal “pass” score.

For TOEFL tests taken on or after 21 January 2026, ETS reports the current 1–6 scale and a CEFR level; the old 0–120 scale remains visible during the transition described by ETS. Any later official document must use the score scale current on its publication date.

## Sources checked

- [Council of Europe — CEFR Companion Volume (2020)](https://rm.coe.int/common-european-framework-of-reference-for-languages-learning-teaching/16809ea0d4)
- [Council of Europe — supplementary descriptor bank and plus levels](https://www.coe.int/en/web/common-european-framework-reference-languages/bank-of-supplementary-descriptors)
- [English Profile — CEFR grammar and vocabulary research](https://englishprofile.org/)
- [Cambridge English — A2 Key handbook for teachers](https://www.cambridgeenglish.org/Images/168163-cambridge-english-key-handbook-for-teachers.pdf)
- [Cambridge English — B1 Preliminary handbook for teachers](https://www.cambridgeenglish.org/Images/168150-b1-preliminary-teachers-handbook.pdf)
- [Cambridge English — B2 First preparation and handbook](https://www.cambridgeenglish.org/exams-and-tests/first/preparation/)
- [IELTS — guide to understanding and using IELTS scores](https://ielts.org/cdn/ielts-guides/guide-to-ielts-scores-2025.pdf)
- [ETS — TOEFL iBT score scale, CEFR comparison, and performance descriptors](https://www.ets.org/toefl/institutions/ibt/score-scale-update.html)

## Next data rule

When a video link is supplied, retain the creator and channel/profile links, verify that embedding is available in Peru, obtain an authorised/platform transcript or conduct direct timecoded review, propose one or more content segments, map each segment to exact topic IDs, and create three evidence-linked questions for human approval.
"""


def main() -> None:
    dataset = build_dataset()
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_JSON.write_text(json.dumps(dataset, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for level in dataset["levels"]:
        filename = level["display_level"].replace("+", "-Plus") + ".md"
        (OUTPUT_DIR / filename).write_text(build_level_markdown(level), encoding="utf-8")
    (OUTPUT_DIR / "INDEX.md").write_text(build_index(dataset), encoding="utf-8")
    (OUTPUT_DIR / "ALIGNMENT-LOGIC.md").write_text(build_alignment_logic(), encoding="utf-8")

    units = [unit for level in dataset["levels"] for module in level["modules"] for unit in module["units"]]
    print(f"Wrote {OUTPUT_JSON}")
    print(f"Wrote {len(dataset['levels']) + 2} Markdown files to {OUTPUT_DIR}")
    print(f"Units: {len(units)}")
    print(f"Grammar targets: {sum(len(unit['grammar_targets']) for unit in units)}")
    print(f"Vocabulary groups: {sum(len(unit['vocabulary_groups']) for unit in units)}")
    print(f"Unit-linked vocabulary items: {sum(len(group['items']) for unit in units for group in unit['vocabulary_groups'])}")


if __name__ == "__main__":
    main()
