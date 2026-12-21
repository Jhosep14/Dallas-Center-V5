#!/usr/bin/env python3
"""Build the offline, source-traceable vocabulary database. Standard library only.

Normal builds use checked-in legacy snapshots and frozen frequency measurements.
Only --refresh-frequency needs wordfreq==3.1.1 (see docs/UNIFIED-VOCABULARY.md).
"""
from __future__ import annotations

import argparse
import csv
import gzip
import hashlib
import io
import json
import re
import sqlite3
import statistics
import subprocess
import tempfile
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "content/vocabulary"
INPUTS = OUTPUT / "sources"
LEVELS = ("A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+")
ALGORITHM = "frequency-spelling-phrase-v1"
TEACHING_POLICY = OUTPUT / "teaching-policy.json"
ADJECTIVE_SEEDS = OUTPUT / "adjective-pair-seeds.json"
ADJECTIVE_SUPPORT = INPUTS / "adjective-wordnet-evidence.json"
SLASH_EXPANSIONS = {
    "businessman/woman": ["businessman", "businesswoman"],
    "watch films/tv": ["watch films", "watch TV"],
}
ABBREVIATIONS = {
    "D&T (design and technology)": ["D&T", "design and technology"],
    "DT (design and technology)": ["DT", "design and technology"],
    "PE (physical education)": ["PE", "physical education"],
}
TRANSLATION = str.maketrans({"’": "'", "‘": "'", "ʼ": "'", "‐": "-", "‑": "-", "–": "-", "—": "-"})


def canonical_json(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def digest(value):
    return hashlib.sha256(value if isinstance(value, bytes) else canonical_json(value).encode()).hexdigest()


def identifier(prefix, value):
    return prefix + "_" + digest(value)[:20]


def normalize(value):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", value).translate(TRANSLATION)).strip().casefold()


def slug(level):
    return level.lower().replace("+", "-plus")


def expand_form(form):
    """Split explicit alternatives; retain the original form in every source record."""
    form = re.sub(r"\s+", " ", unicodedata.normalize("NFKC", form).translate(TRANSLATION)).strip()
    if form in ABBREVIATIONS:
        return ABBREVIATIONS[form]
    if normalize(form) in SLASH_EXPANSIONS:
        return SLASH_EXPANSIONS[normalize(form)]
    return list(dict.fromkeys(part.strip() for part in form.split("/") if part.strip()))


def topic_key(value):
    return normalize(value.replace("&", " and "))


def write_json(path, value, pretty=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, ensure_ascii=False, indent=2 if pretty else None, separators=None if pretty else (",", ":")) + "\n"
    path.write_text(text, encoding="utf-8")


def write_gzip(path, text):
    # A fixed header makes snapshots and builds reproducible across runs.
    buffer = io.BytesIO()
    with gzip.GzipFile(filename="", mode="wb", fileobj=buffer, mtime=0) as stream:
        stream.write(text.encode("utf-8"))
    path.write_bytes(buffer.getvalue())


def project_game(document):
    """Extract English lexical targets, never Spanish prompts, distractors, or prose."""
    game = document.get("game_key")
    fields = ("level", "game_key", "review_status", "source_book_id", "source_book_title", "printed_cefr", "mapping_status", "source_vocabulary_id", "source_vocabulary_title", "source_vocabulary_url")
    result = {key: document[key] for key in fields if key in document}
    records = []
    for bi, block in enumerate(document.get("blocks", [])):
        for si, item in enumerate(block.get("sets", [])):
            base = {
                "source_set_unit_ids": item.get("source_unit_ids", []),
                "source_set_progression_units": item.get("progression_units", []),
                "source_block": item.get("block", block.get("block")),
            }
            pointer = f"/blocks/{bi}/sets/{si}"

            def add(term, form, topic, locator, **extra):
                if not isinstance(form, str) or not form.strip():
                    return
                record = dict(base, original_form=form, term_id=term.get("term_id"), topic=topic, **extra)
                for key in ("part_of_speech", "cefr_level", "source_level", "origin", "difficulty_band", "spanish"):
                    if term.get(key):
                        record[key] = term[key]
                record["locator"] = locator
                records.append(record)

            if game == "connections":
                for gi, group in enumerate(item.get("groups", [])):
                    for ti, term in enumerate(group.get("terms", [])):
                        add(term, term.get("english"), group.get("category"), f"{pointer}/groups/{gi}/terms/{ti}")
            elif game in ("hidden-words", "spelling-bee"):
                key = "word_pool" if game == "hidden-words" else "targets"
                topics = {term_id: group["topic"] for group in item.get("topics", []) for term_id in group.get("term_ids", [])}
                for ti, term in enumerate(item.get(key, [])):
                    add(term, term.get("english"), topics.get(term.get("term_id")), f"{pointer}/{key}/{ti}")
            elif game == "wordle":
                term = item.get("target", {})
                add(term, term.get("english"), None, pointer + "/target")
            elif game == "strands":
                for pi, term in enumerate(item.get("paths", [])):
                    if term.get("kind") == "theme":
                        add(term, term.get("answer"), item.get("theme"), f"{pointer}/paths/{pi}")
            elif game == "deep-vocabulary":
                for qi, question in enumerate(item.get("questions", [])):
                    if not question.get("term_id"):
                        continue
                    form = question.get("prompt")
                    if question.get("mode") == "spanish-to-english":
                        form = question["options"][question["correct_index"]]
                    elif question.get("mode") not in ("english-to-spanish", "synonym-or-partial-synonym"):
                        raise ValueError(f"Unsupported Deep Vocabulary mode: {question.get('mode')}")
                    add(question, form, question.get("semantic_subcategory") or question.get("semantic_category"), f"{pointer}/questions/{qi}", relation_review_status=question.get("relation_review_status"))
            elif game == "the-grammar":
                for wi, form in enumerate(item.get("approved_vocabulary_context", [])):
                    add({}, form, item.get("unit_topic"), f"{pointer}/approved_vocabulary_context/{wi}", role="grammar_vocabulary_context")
    # Repeated appearances keep their exact JSON pointers without duplicating records.
    grouped = {}
    for record in records:
        locator = record.pop("locator")
        key = canonical_json(record)
        if key not in grouped:
            grouped[key] = dict(record, locators=[])
        grouped[key]["locators"].append(locator)
    result["records"] = [grouped[key] for key in sorted(grouped)]
    return result


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def capture_sources(legacy_root):
    """Capture only explicit lexical data; normal builds never need sibling folders."""
    INPUTS.mkdir(parents=True, exist_ok=True)
    docs = {}

    def add_document(document, origin):
        projection = project_game(document)
        if not projection["records"]:
            return
        key = digest(projection)
        if key not in docs:
            docs[key] = {"projection": projection, "origins": []}
        if origin not in docs[key]["origins"]:
            docs[key]["origins"].append(origin)

    base = legacy_root / "game-documentation"
    copied = []
    for source, filename in [
        (base / "a1-a2plus/vocabulary-review.csv", "a1-a2plus-vocabulary-review.csv"),
        (base / "b1-b2plus/vocabulary-review.csv", "b1-b2plus-vocabulary-review.csv"),
        (base / "ideas-vocabulary-bank.json", "ideas-vocabulary-bank.json"),
    ]:
        raw = source.read_bytes()
        (INPUTS / filename).write_bytes(raw)
        copied.append({"snapshot": filename, "original_project": "Dallas Center Games", "original_path": str(source.relative_to(legacy_root)), "sha256": digest(raw)})
    legacy_files = sorted(base.glob("*/exercise-sets/*/*.json")) + sorted((base / "archive").rglob("*.json"))
    for path in legacy_files:
        raw = path.read_bytes()
        add_document(json.loads(raw), {"project": "Dallas Center Games", "path": str(path.relative_to(legacy_root)), "sha256": digest(raw), "version": "legacy"})
    # Every reachable content revision, including the V3 baseline, not just HEAD.
    revisions = git("log", "--all", "--format=%H", "--", "content/games").decode().splitlines()
    seen_blobs = set()
    for revision in revisions:
        for line in git("ls-tree", "-r", revision, "--", "content/games").decode().splitlines():
            meta, path = line.split("\t")
            blob = meta.split()[2]
            if blob in seen_blobs or not path.endswith(".json"):
                continue
            seen_blobs.add(blob)
            raw = git("show", blob)
            add_document(json.loads(raw), {"project": "Dallas Games V.4 Git history", "path": path, "git_revision": revision, "git_blob": blob, "sha256": digest(raw), "version": "historical"})
    for item in docs.values():
        item["origins"].sort(key=canonical_json)
    write_gzip(INPUTS / "legacy-games.json.gz", canonical_json([docs[key] for key in sorted(docs)]) + "\n")
    write_json(INPUTS / "snapshot-manifest.json", {"copied_sources": copied, "history_content_revisions": revisions, "unique_git_blobs_examined": len(seen_blobs), "projected_documents": len(docs), "excluded": ["V2 catalog UI (no lexical database)", "learning-path sample sentences (not a vocabulary list)", "reading prose and questions", "ungraded WordNet and recognition lexicons"]}, pretty=True)


def load_inputs():
    """Return normalized evidence with raw provenance and explicit source assertions."""
    sources = {}
    records = []

    def source(kind, path, raw, metadata=None):
        item = {"kind": kind, "path": path, "sha256": digest(raw), **(metadata or {})}
        sid = identifier("src", item)
        sources[sid] = dict(id=sid, **item)
        return sid

    for filename in ("a1-a2plus-vocabulary-review.csv", "b1-b2plus-vocabulary-review.csv"):
        path = INPUTS / filename
        raw = path.read_bytes()
        original = next(s for s in json.loads((INPUTS / "snapshot-manifest.json").read_text())["copied_sources"] if s["snapshot"] == filename)
        if digest(raw) != original["sha256"]:
            raise ValueError(f"Source snapshot fingerprint mismatch: {filename}")
        sid = source("book_source_list", "sources/" + filename, raw, {"origin": original})
        for number, row in enumerate(csv.DictReader(io.StringIO(raw.decode())), start=2):
            records.append({
                "source_id": sid, "level": row.get("playable_level", row.get("proposed_playable_level")),
                "original_form": row["display_form"], "topic": row["vocabulary_section"],
                "source_unit_id": row["source_unit_id"], "source_progression_unit": int(row["progression_unit"]),
                "source_unit_title": row["unit_title"], "source_block": int(row["block"]),
                "source_cefr": row["source_cefr"], "cefr_assertion": "book_level",
                "source_review_status": row["review_status"], "mapping_status": row["mapping_status"],
                "locators": [f"row:{number}"], "context": row,
            })

    path = ROOT / "content/vocabulary-catalog.json"
    raw = path.read_bytes()
    catalog = json.loads(raw)
    sid = source("current_catalog", "content/vocabulary-catalog.json", raw)
    for i, term in enumerate(catalog["terms"]):
        records.append({"source_id": sid, "level": term["level"], "original_form": term["english"], "term_id": term["term_id"],
                        "topic": term["section"], "source_unit_id": term["source_unit_id"], "source_progression_unit": term["progression_unit"],
                        "source_unit_title": term["unit_title"], "source_block": term["block"],
                        "source_review_status": catalog["review_status"], "locators": [f"/terms/{i}"], "context": term})

    raw = (INPUTS / "ideas-vocabulary-bank.json").read_bytes()
    bank = json.loads(raw)
    original = next(s for s in json.loads((INPUTS / "snapshot-manifest.json").read_text())["copied_sources"] if s["snapshot"] == "ideas-vocabulary-bank.json")
    if digest(raw) != original["sha256"]:
        raise ValueError("Source snapshot fingerprint mismatch: ideas-vocabulary-bank.json")
    sid = source("supplemental_bank", "sources/ideas-vocabulary-bank.json", raw, {"original_source": bank["source"], "origin": original})
    for i, term in enumerate(bank["terms"]):
        for level in term["target_levels"]:
            records.append({"source_id": sid, "level": level, "original_form": term["english"], "term_id": term["term_id"], "topic": term["topic"],
                            "source_cefr": term["source_level"], "cefr_assertion": "supplemental_source_label", "source_review_status": term["review_status"],
                            "locators": [f"/terms/{i}"], "context": term})

    source_unit_index = {(r["level"], r["source_unit_id"]): r["source_progression_unit"] for r in records if r.get("source_unit_id") and r.get("source_progression_unit")}
    projections = json.loads(gzip.decompress((INPUTS / "legacy-games.json.gz").read_bytes()))
    for path in sorted((ROOT / "content/games").glob("*/*.json")):
        raw = path.read_bytes()
        projection = project_game(json.loads(raw))
        if projection["records"]:
            projections.append({"projection": projection, "origins": [{"project": "Dallas Games V.4", "path": str(path.relative_to(ROOT)), "sha256": digest(raw), "version": "current"}]})
    # Merge exact lexical projections across versions, retaining every origin.
    merged = {}
    for item in projections:
        key = digest(item["projection"])
        if key not in merged:
            merged[key] = {"projection": item["projection"], "origins": []}
        for origin in item["origins"]:
            if origin not in merged[key]["origins"]:
                merged[key]["origins"].append(origin)
    for key in sorted(merged):
        item = merged[key]
        doc = item["projection"]
        origins = sorted(item["origins"], key=canonical_json)
        sid = "src_" + key[:20]
        sources[sid] = {"id": sid, "kind": "game_lexical_projection", "origins": origins,
                        "current": any(origin["version"] == "current" for origin in origins),
                        "projection_sha256": key,
                        "metadata": {k: v for k, v in doc.items() if k != "records"}}
        for term in doc["records"]:
            exact_unit = None
            # A term ID encodes a precise unit; a set spanning a block does not.
            match = re.search(r"(?:-u|-unit-)(\d{2})(?:-|$)", term.get("term_id") or "")
            unit = int(match[1]) if match else None
            if match and "-unit-" in match[0]:
                exact_unit = (term["term_id"] or "")[:match.end(1)]
            else:
                for candidate in term["source_set_unit_ids"]:
                    m = re.search(r"-unit-(\d{2})(?:-|$)", candidate)
                    if m and int(m[1]) == unit:
                        exact_unit = candidate[:m.end(1)]
                        break
            if unit is None and len(term["source_set_unit_ids"]) == 1:
                candidate = term["source_set_unit_ids"][0]
                m = re.search(r"-unit-(\d{2})(?:-|$)", candidate)
                if m:
                    exact_unit = candidate[:m.end(1)]
                    # Source unit numbering can differ from progression numbering.
                    if len(term["source_set_progression_units"]) == 1:
                        unit = term["source_set_progression_units"][0]
            is_oxford = term.get("origin") == "oxford-3000-5000"
            progression = source_unit_index.get((doc["level"], exact_unit))
            if progression is None and re.search(r"-u\d{2}(?:-|$)", term.get("term_id") or ""):
                progression = unit
            records.append({"source_id": sid, "level": doc["level"], "original_form": term["original_form"], "term_id": term.get("term_id"),
                            "topic": term.get("topic"), "source_unit_id": exact_unit, "source_progression_unit": progression,
                            "source_block": term.get("source_block"), "source_cefr": term.get("cefr_level") or term.get("source_level") or doc.get("printed_cefr"),
                            "cefr_assertion": "reference_headword" if is_oxford else "game_or_book_level",
                            "source_review_status": doc.get("review_status"), "mapping_status": doc.get("mapping_status"),
                            "locators": term["locators"], "context": {"term": {k: v for k, v in term.items() if k not in ("locators", "original_form", "term_id", "topic", "source_block")}}})
    return sources, records


def expanded_records(records):
    result = []
    for record in records:
        if record["level"] not in LEVELS:
            raise ValueError(f"Unknown level: {record['level']}")
        for form in expand_form(record["original_form"]):
            if not re.search(r"[a-zA-Z]", form):
                raise ValueError(f"Nonlexical target: {form}")
            result.append(dict(record, word=form, normalized_word=normalize(form)))
    return result


def refresh_frequency(records):
    from importlib.metadata import version
    from wordfreq import zipf_frequency
    if version("wordfreq") != "3.1.1":
        raise ValueError("Frequency snapshots require wordfreq==3.1.1")
    forms = sorted({record["normalized_word"] for record in records})
    measurements = {}
    for form in forms:
        tokens = re.findall(r"[a-z]+(?:'[a-z]+)?", form)
        measurements[form] = {"zipf": zipf_frequency(form, "en", wordlist="large"),
                              "token_zipf": [zipf_frequency(token, "en", wordlist="large") for token in tokens]}
    write_json(INPUTS / "frequency.json", {"package": "wordfreq", "version": "3.1.1", "language": "en", "wordlist": "large", "source": "https://github.com/rspeer/wordfreq", "data_license": "CC BY-SA 4.0", "measurements": measurements})


def complexity(word, frequency, idiomatic=False):
    """An explainable ordering heuristic, not a CEFR or pronunciation classifier."""
    tokens = re.findall(r"[a-z]+(?:'[a-z]+)?", word)
    token_zipf = frequency["token_zipf"]
    positive = [value for value in token_zipf if value > 0]
    missing = not positive or any(value == 0 for value in token_zipf)
    # For phrases, use the least common constituent and charge phrase length
    # separately. wordfreq phrase estimates are not observed phrase frequencies.
    zipf = min(positive) if positive and len(tokens) > 1 else frequency["zipf"]
    rarity = round(max(0, min(1, (6.5 - (zipf if zipf > 0 else 1.5)) / 5)) * 60, 3)
    letters = [char for char in word if char.isalpha()]
    length = round(min(12, max(0, len(letters) - 3) * .6), 3)
    phrase = round(min(15, max(0, len(tokens) - 1) * 3), 3)
    clusters = sum(len(re.findall(r"[bcdfghjklmnpqrstvwxyz]{3,}", token)) for token in tokens)
    patterns = sum(len(re.findall(r"ough|eigh|tion|sion|tch|dge|ph|qu|kn|wr|mb$", token)) for token in tokens)
    orthography = min(8, clusters * 1.25 + patterns * .75 + word.count("-") * .5)
    idiom = 5 if idiomatic else 0
    components = {"rarity": rarity, "length": length, "phrase_length": phrase, "orthography": orthography, "idiom": idiom}
    return {"score": round(sum(components.values()), 3), "components": components, "frequency_zipf_used": zipf,
            "frequency_missing": missing, "token_count": len(tokens), "letter_count": len(letters)}


def teaching_topic(entry, evidence, sources, topics, policy):
    """Choose one teaching home; all other source-topic memberships remain evidence."""
    aliases = {topic_key(alias): name for name, variants in policy["topic_aliases"].items() for alias in [name, *variants]}
    ranks = {"book_source_list": 0, "current_catalog": 1, "supplemental_bank": 2, "game_lexical_projection": 3}

    def preference(ref):
        source = sources[ref["source_id"]]
        name = topics[ref["topic_id"]]["name"]
        inherited = {"source": 0, "same_word_same_level": 1, "same_word_other_level_requires_review": 2, "general_group_requires_review": 3}[ref["topic_assignment"]]
        legacy = source["kind"] == "game_lexical_projection" and not source["current"]
        return inherited, ranks[source["kind"]], legacy, len(name.split()), topic_key(name), ref["id"]

    refs = sorted((evidence[eid] for eid in entry["evidence_ids"]), key=preference)
    chosen = refs[0]
    original = topics[chosen["topic_id"]]["name"]
    name = aliases.get(topic_key(original), original)
    word = normalize(entry["word"])
    # A closed set has its own natural order. Ambiguous words such as May and
    # spring require a corresponding topic assertion, rather than spelling alone.
    for group in policy["closed_sets"]:
        if word not in group["words"]:
            continue
        pattern = group.get("source_topic_pattern")
        if pattern and not any(re.search(pattern, topics[r["topic_id"]]["normalized_name"]) for r in refs if r["topic_assignment"] in ("source", "same_word_same_level")):
            continue
        name = group["name"]
        break
    return name, chosen["id"]


def partition_topic_groups(groups, count):
    """Balance adjacent *whole groups* when a theme needs more than one unit."""
    if count == 1:
        return [groups]
    if not 1 <= count <= len(groups):
        raise ValueError("Each thematic unit needs at least one complete teaching group")
    prefix = [0]
    for group in groups:
        prefix.append(prefix[-1] + len(group["entries"]))
    target = prefix[-1] / count
    costs, previous = {(0, 0): 0}, {}
    for part in range(1, count + 1):
        for end in range(part, len(groups) + 1):
            choices = [(costs[(part - 1, start)] + (prefix[end] - prefix[start] - target) ** 2, start)
                       for start in range(part - 1, end) if (part - 1, start) in costs]
            costs[(part, end)], previous[(part, end)] = min(choices)
    boundaries = [len(groups)]
    for part in range(count, 0, -1):
        boundaries.append(previous[(part, boundaries[-1])])
    boundaries.reverse()
    return [groups[start:end] for start, end in zip(boundaries, boundaries[1:])]


def organize_teaching_units(level, entries, evidence, sources, topics, policy):
    """Keep complete topic sets together before ordering thematic units by complexity."""
    grouped = {}
    closed_sets = {group["name"]: {word: i for i, word in enumerate(group["words"])} for group in policy["closed_sets"]}
    for entry in entries:
        name, evidence_id = teaching_topic(entry, evidence, sources, topics, policy)
        family = policy["topic_families"].get(name) or next(family["name"] for family in policy["families"] if re.search(family["pattern"], topic_key(name)))
        if name not in grouped:
            grouped[name] = {"id": identifier("teach", {"level": level, "topic": topic_key(name)}), "level": level,
                             "name": name, "family": family, "entries": []}
        grouped[name]["entries"].append(entry)
        entry["teaching_topic_evidence_id"] = evidence_id
    families = defaultdict(list)
    for group in grouped.values():
        natural = closed_sets.get(group["name"])
        group["entries"].sort(key=lambda e: (natural.get(normalize(e["word"]), len(natural)) if natural is not None else e["complexity"]["score"],
                                             e["complexity"]["score"], normalize(e["word"])))
        group["mean_complexity"] = round(statistics.mean(e["complexity"]["score"] for e in group["entries"]), 3)
        group["word_order"] = "natural_set_order" if natural is not None else "ascending_word_complexity"
        families[group["family"]].append(group)
    for groups in families.values():
        groups.sort(key=lambda group: (group["mean_complexity"], topic_key(group["name"])))
    # A theme with only two incidental advanced-level words should not occupy a
    # whole unit while word formation needs several. Merge small related themes
    # before allocating units, preserving every complete teaching group.
    family_names = {name: [name] for name in families}
    weight = lambda name: sum(len(group["entries"]) for group in families[name])
    minimum_theme = len(entries) / policy["unit_count"] * policy["small_theme_fraction_of_unit"]
    while len(families) > 1:
        small = min(families, key=lambda name: (weight(name), name))
        if weight(small) >= minimum_theme:
            break

        def affinity(target):
            choices = [policy["related_families"].get(name, []) for name in family_names[small]]
            distance = min((related.index(other) for related in choices for other in family_names[target] if other in related), default=100)
            return distance, weight(target), target

        target = min((name for name in families if name != small), key=affinity)
        families[target].extend(families.pop(small))
        families[target].sort(key=lambda group: (group["mean_complexity"], topic_key(group["name"])))
        family_names[target].extend(family_names.pop(small))
    allocations = {family: 1 for family in families}
    unit_count = policy["unit_count"]
    if len(grouped) < unit_count or len(families) > unit_count:
        raise ValueError(f"{level}: cannot create {unit_count} nonempty units from the available topic groups")
    while sum(allocations.values()) < unit_count:
        candidates = [family for family, groups in families.items() if allocations[family] < len(groups)]
        family = min(candidates, key=lambda name: (-sum(len(g["entries"]) for g in families[name]) / (allocations[name] + 1), name))
        allocations[family] += 1
    units = []
    for family in sorted(families):
        partitions = partition_topic_groups(families[family], allocations[family])
        title = " / ".join(family_names[family])
        for part, groups in enumerate(partitions, 1):
            members = [entry for group in groups for entry in group["entries"]]
            units.append({"title": title + (f" · {part}" if len(partitions) > 1 else ""), "groups": groups,
                          "mean_complexity": round(statistics.mean(e["complexity"]["score"] for e in members), 3)})
    units.sort(key=lambda unit: (unit["mean_complexity"], unit["title"]))
    ordered_entries, ordered_groups, summaries = [], [], []
    for number, unit in enumerate(units, 1):
        members = []
        for group in unit["groups"]:
            group_rank = len(ordered_groups) + 1
            for index, entry in enumerate(group["entries"], 1):
                entry.update(rank=len(ordered_entries) + 1, unit=number, block=(number - 1) // 3 + 1,
                             teaching_group_id=group["id"], teaching_topic=group["name"], rank_within_topic=index)
                ordered_entries.append(entry)
                members.append(entry)
            ordered_groups.append({key: value for key, value in group.items() if key != "entries"} | {
                "unit": number, "rank": group_rank, "entry_count": len(group["entries"]),
                "word_ids": [e["word_id"] for e in group["entries"]],
                "source_topic_ids": sorted({tid for e in group["entries"] for tid in e["topic_ids"]})})
        summaries.append({"unit": number, "title": unit["title"], "block": (number - 1) // 3 + 1,
                          "entry_count": len(members), "rank_start": members[0]["rank"], "rank_end": members[-1]["rank"],
                          "mean_complexity": unit["mean_complexity"],
                          "minimum_complexity": min(e["complexity"]["score"] for e in members), "maximum_complexity": max(e["complexity"]["score"] for e in members),
                          "teaching_group_ids": [group["id"] for group in unit["groups"]],
                          "topic_counts": dict(sorted(Counter(tid for e in members for tid in e["topic_ids"]).items()))})
    return {"level": level, "ordering": policy["version"], "complexity_algorithm": ALGORITHM, "groups": ordered_groups, "entries": ordered_entries}, summaries


def build_data(sources, records, frequencies):
    words = {}
    topics = {}
    evidence = {}
    pairs = defaultdict(list)
    # Prefer book/catalog spellings over lowercase game targets (e.g. Italy).
    priorities = {"book_source_list": 0, "current_catalog": 1, "supplemental_bank": 2, "game_lexical_projection": 3}
    records.sort(key=lambda r: (priorities[sources[r["source_id"]]["kind"]], r["normalized_word"], r["source_id"], canonical_json(r)))
    known_topics = defaultdict(set)
    related_topics = defaultdict(set)
    for record in records:
        if record.get("topic"):
            known_topics[(record["normalized_word"], record["level"])].add(record["topic"])
            related_topics[record["normalized_word"]].add(record["topic"])
    for record in records:
        key = record["normalized_word"]
        wid = identifier("word", key)
        if wid not in words:
            words[wid] = {"id": wid, "word": record["word"], "normalized_word": key, "display_forms": set(), "parts_of_speech": set()}
        word = words[wid]
        word["display_forms"].add(record["word"])
        pos = record.get("context", {}).get("term", {}).get("part_of_speech")
        if pos:
            word["parts_of_speech"].add(pos)
        # Resolve missing game topics from same-level lexical source matches.
        if record.get("topic"):
            names, assignment = [record["topic"]], "source"
        elif known_topics[(key, record["level"])]:
            names, assignment = sorted(known_topics[(key, record["level"])]), "same_word_same_level"
        elif related_topics[key]:
            names, assignment = sorted(related_topics[key]), "same_word_other_level_requires_review"
        else:
            pos_names = {"noun": "General nouns", "verb": "General actions and processes", "adjective": "General description and qualities", "adverb": "General time, manner and degree"}
            names, assignment = [pos_names.get(pos, "General vocabulary")], "general_group_requires_review"
        for name in names:
            tid = identifier("topic", topic_key(name))
            if tid not in topics:
                topics[tid] = {"id": tid, "name": name, "normalized_name": topic_key(name)}
            item = {k: v for k, v in record.items() if k not in ("word", "normalized_word", "topic")}
            item.update(word_id=wid, topic_id=tid, topic_assignment=assignment)
            eid = identifier("ev", item)
            if eid not in evidence:
                evidence[eid] = dict(id=eid, **item)
                pairs[(record["level"], wid)].append(eid)
    # Editorial tags describe an additional sense of an existing headword.
    # Keep the original part of speech, topics, and evidence on its source rows.
    adjective_tags = {normalize(form) for form in json.loads(ADJECTIVE_SEEDS.read_text()).get("adjective_tags", [])}
    for form in adjective_tags:
        word_id = identifier("word", form)
        if word_id not in words:
            raise ValueError(f"Cannot tag an adjective absent from the word database: {form}")
        words[word_id]["parts_of_speech"].add("adjective")
    for word in words.values():
        word["display_forms"] = sorted(word["display_forms"])
        word["parts_of_speech"] = sorted(word["parts_of_speech"])
        word["lexical_type"] = "phrase" if " " in word["normalized_word"] else "hyphenated_word" if "-" in word["normalized_word"] else "word"
    levels = {}
    unit_summary = {}
    policy = json.loads(TEACHING_POLICY.read_text())
    for level in LEVELS:
        entries = []
        for (lv, wid), evidence_ids in pairs.items():
            if lv != level:
                continue
            word = words[wid]
            refs = [evidence[eid] for eid in evidence_ids]
            topic_ids = sorted({ref["topic_id"] for ref in refs})
            idiomatic = any(re.search(r"idiom|phrasal|simile", topics[tid]["normalized_name"]) for tid in topic_ids)
            measurement = frequencies.get(word["normalized_word"])
            if measurement is None:
                raise ValueError(f"Missing frozen frequency for {word['word']!r}; run --refresh-frequency with wordfreq==3.1.1")
            score = complexity(word["normalized_word"], measurement, idiomatic)
            source_ids = sorted({ref["source_id"] for ref in refs})
            legacy_only = all(sources[sid]["kind"] == "game_lexical_projection" and not sources[sid]["current"] for sid in source_ids)
            flags = ["legacy_only_requires_review"] if legacy_only else []
            if score["frequency_missing"]:
                flags.append("frequency_missing_or_partial")
            if any(ref["topic_assignment"].endswith("requires_review") for ref in refs):
                flags.append("topic_requires_review")
            entries.append({"word_id": wid, "word": word["word"], "topic_ids": topic_ids,
                            "source_unit_ids": sorted({ref["source_unit_id"] for ref in refs if ref.get("source_unit_id")}),
                            "source_ids": source_ids, "evidence_ids": sorted(evidence_ids), "complexity": score,
                            "review_status": "source_review_required", "review_flags": flags})
        entries.sort(key=lambda e: (e["complexity"]["score"], words[e["word_id"]]["normalized_word"]))
        count = len(entries)
        for index, entry in enumerate(entries):
            entry["complexity_rank"] = index + 1
            entry["complexity"]["percentile_in_level"] = round(index / max(1, count - 1) * 100, 2)
            entry["complexity"]["band_in_level"] = ("foundation", "developing", "stretch")[min(2, index * 3 // count)]
        levels[level], unit_summary[level] = organize_teaching_units(level, entries, evidence, sources, topics, policy)
    return {"words": sorted(words.values(), key=lambda w: w["normalized_word"]), "topics": sorted(topics.values(), key=lambda t: t["normalized_name"]),
            "sources": sorted(sources.values(), key=lambda s: s["id"]), "evidence": sorted(evidence.values(), key=lambda e: e["id"]), "levels": levels, "units": unit_summary}


def adjective_candidates(data):
    """The same conservative, reproducible pool used in the adjective audit."""
    topic_ids = {topic["id"] for topic in data["topics"] if re.search(r"adjectiv", topic["name"], re.I)
                 and not re.search(r"formation|suffix|adverbs|prepositional|near.synonyms", topic["name"], re.I)}
    tagged = {word["id"] for word in data["words"] if "adjective" in word["parts_of_speech"]}
    source_topic = {ref["word_id"] for ref in data["evidence"] if ref["topic_id"] in topic_ids}
    return {wid: "part_of_speech_tag" if wid in tagged else "adjective_topic_candidate" for wid in tagged | source_topic}


def adjective_seed_rows():
    seeds = json.loads(ADJECTIVE_SEEDS.read_text())
    rows = []
    for kind, group in (("opposites", "opposites"), ("near_synonyms", "related"), ("stronger_degree", "related")):
        for index, row in enumerate(seeds[kind]):
            if len(row) != 4 or not all(isinstance(value, str) and value.strip() for value in row):
                raise ValueError(f"Invalid adjective seed {kind}/{index}")
            left, right, topic, sense = row
            if normalize(left) == normalize(right):
                raise ValueError(f"An adjective cannot pair with itself: {left}")
            rows.append({"group": group, "relation_type": "opposite" if kind == "opposites" else "near_synonym" if kind == "near_synonyms" else kind,
                         "left": left, "right": right, "topic": topic, "sense": sense, "seed_ref": f"/{kind}/{index}"})
    return seeds, rows


def capture_adjective_evidence(data, directory):
    """Capture reference IDs/links from the official WordNet 3.0 adjective files."""
    _, rows = adjective_seed_rows()
    forms = {normalize(row[side]) for row in rows for side in ("left", "right")}
    forms |= {word["normalized_word"] for word in data["words"] if word["id"] in adjective_candidates(data)}
    raw = (directory / "data.adj").read_bytes()
    synsets, lookup = {}, defaultdict(set)
    for line in raw.decode().splitlines():
        if not line or not line[0].isdigit():
            continue
        fields = line.partition("|")[0].split()
        count = int(fields[3], 16)
        names = [normalize(re.sub(r"\((?:a|p|ip)\)$", "", fields[i].replace("_", " "))) for i in range(4, 4 + count * 2, 2)]
        start = 4 + count * 2
        pointers = [fields[i:i + 4] for i in range(start + 1, start + 1 + int(fields[start]) * 4, 4)]
        synsets[fields[0]] = {"names": names, "pointers": pointers}
        for name in names:
            lookup[name].add(fields[0])
    matches = {}
    for form in sorted(forms):
        # WNDB may spell compounds with underscores/spaces where this source
        # corpus uses a hyphen. This affects reference lookup, not word identity.
        found = lookup[form] | lookup[form.replace("-", " ")]
        matches[form] = {"adjective_synsets": sorted(found), "adjective_lookup_found": bool(found)}
    supports = {}
    for row in rows:
        left, right = normalize(row["left"]), normalize(row["right"])
        key = identifier("wnpair", sorted((left, right)))
        a, b = set(matches[left]["adjective_synsets"]), set(matches[right]["adjective_synsets"])
        direct, similar = [], []
        for source_ids, target_ids, source_word, target_word in ((a, b, left, right), (b, a, right, left)):
            for sid in sorted(source_ids):
                for pointer, target, _, indexes in synsets[sid]["pointers"]:
                    if target not in target_ids or pointer not in ("!", "&"):
                        continue
                    if pointer == "!":
                        si, ti = int(indexes[:2], 16), int(indexes[2:], 16)
                        if si and synsets[sid]["names"][si - 1].replace("-", " ") != source_word.replace("-", " "):
                            continue
                        if ti and synsets[target]["names"][ti - 1].replace("-", " ") != target_word.replace("-", " "):
                            continue
                        direct.append([sid, target])
                    else:
                        similar.append([sid, target])
        supports[key] = {"shared_synsets": sorted(a & b), "direct_antonym_links": direct, "adjective_similarity_links": similar}
    write_json(ADJECTIVE_SUPPORT, {"source": "Princeton WordNet 3.0", "source_url": "https://wordnet.princeton.edu/", "download_url": "https://wordnetcode.princeton.edu/3.0/WordNet-3.0.tar.gz",
                                 "data_adj_sha256": digest(raw), "policy": "Reference lookup across possible senses; it does not automatically verify the curated teaching sense or intensity ordering.",
                                 "words": matches, "pair_support": supports})
    (INPUTS / "WORDNET-3.0-LICENSE.txt").write_bytes((directory / "LICENSE").read_bytes())


def build_adjective_pairs(data):
    seeds, rows = adjective_seed_rows()
    support = json.loads(ADJECTIVE_SUPPORT.read_text())
    words = {word["normalized_word"]: word for word in data["words"]}
    initial = adjective_candidates(data)
    levels_by_word = defaultdict(list)
    for level, document in data["levels"].items():
        for entry in document["entries"]:
            levels_by_word[entry["word_id"]].append(level)
    proposals, merged = {}, {}

    def member(value):
        key = normalize(value)
        if key not in support["words"]:
            raise ValueError(f"Missing adjective reference snapshot for {value}; use --capture-adjective-evidence")
        reference = support["words"][key]
        if key in words:
            word = words[key]
            return {"word": value, "normalized_word": key, "word_id": word["id"], "proposal_id": None,
                    "status": "in_word_database", "source_levels": levels_by_word[word["id"]],
                    "initial_adjective_evidence": initial.get(word["id"], "additional_adjective_sense_requires_review"), "wordnet": reference}
        pid = identifier("adj_proposal", key)
        if pid not in proposals:
            proposals[pid] = {"id": pid, "word": value, "normalized_word": key, "status": "proposed_not_in_word_database",
                              "part_of_speech": "adjective_phrase" if " " in key else "adjective", "cefr_level": None, "unit": None,
                              "wordnet": reference, "source": "curated_missing_partner", "review_status": "requires_linguistic_and_level_review"}
        return {"word": value, "normalized_word": key, "word_id": None, "proposal_id": pid, "status": "proposed_not_in_word_database",
                "source_levels": [], "wordnet": reference}

    for row in rows:
        a, b = member(row["left"]), member(row["right"])
        if not a["word_id"] and not b["word_id"]:
            raise ValueError(f"A pair must include at least one sourced database entry: {row['left']} / {row['right']}")
        key = (row["group"], *sorted((a["normalized_word"], b["normalized_word"])))
        if key not in merged:
            pair_id = identifier("adj_pair", key)
            merged[key] = {"id": pair_id, "group": row["group"], "relation_type": row["relation_type"], "left": a, "right": b,
                           "topics": set(), "sense_notes": set(), "seed_refs": set(), "relation_types": set()}
        pair = merged[key]
        if row["relation_type"] == "stronger_degree":
            # Stronger-degree arrows must retain base -> stronger orientation.
            pair.update(left=a, right=b, relation_type="stronger_degree")
        pair["topics"].add(row["topic"])
        pair["sense_notes"].add(row["sense"])
        pair["seed_refs"].add(row["seed_ref"])
        pair["relation_types"].add(row["relation_type"])
    pairs = []
    source_alternatives = defaultdict(set)
    source_lexical_relations = defaultdict(set)
    for ref in data["evidence"]:
        variants = {normalize(value) for value in expand_form(ref["original_form"])}
        if len(variants) == 2:
            source_alternatives[tuple(sorted(variants))].add(ref["id"])
        relation = ref.get("context", {}).get("lexical_relation", {})
        if relation.get("usable") and relation.get("clue"):
            source_lexical_relations[tuple(sorted((normalize(ref["original_form"]), normalize(relation["clue"]))))].add(ref["id"])
    for pair in merged.values():
        for key in ("topics", "sense_notes", "seed_refs", "relation_types"):
            pair[key] = sorted(pair[key])
        pair["shared_source_levels"] = [level for level in LEVELS if level in pair["left"]["source_levels"] and level in pair["right"]["source_levels"]]
        pair["reference_levels"] = [level for level in LEVELS if level in pair["left"]["source_levels"] or level in pair["right"]["source_levels"]]
        key = identifier("wnpair", sorted((pair["left"]["normalized_word"], pair["right"]["normalized_word"])))
        if key not in support["pair_support"]:
            raise ValueError("Missing frozen adjective pair reference; use --capture-adjective-evidence")
        pair["dictionary_support"] = support["pair_support"][key]
        source_key = tuple(sorted((pair["left"]["normalized_word"], pair["right"]["normalized_word"])))
        pair["source_alternative_evidence_ids"] = sorted(source_alternatives[source_key])
        pair["source_lexical_relation_evidence_ids"] = sorted(source_lexical_relations[source_key])
        pair["review_status"] = seeds["review_status"]
        flags = []
        if pair["left"]["proposal_id"] or pair["right"]["proposal_id"]:
            flags.append("contains_proposed_addition")
        if not pair["left"]["wordnet"]["adjective_lookup_found"] or not pair["right"]["wordnet"]["adjective_lookup_found"]:
            flags.append("adjective_or_phrase_sense_requires_manual_check")
        if not pair["shared_source_levels"]:
            flags.append("joint_level_mapping_required")
        pair["review_flags"] = flags
        pairs.append(pair)
    pairs.sort(key=lambda pair: (pair["group"], pair["topics"], pair["left"]["normalized_word"], pair["right"]["normalized_word"]))
    coverage = []
    for key, word in sorted(words.items()):
        if word["id"] not in initial:
            continue
        opposite = [pair["id"] for pair in pairs if pair["group"] == "opposites" and any(side["word_id"] == word["id"] for side in (pair["left"], pair["right"]))]
        related = [pair["id"] for pair in pairs if pair["group"] == "related" and any(side["word_id"] == word["id"] for side in (pair["left"], pair["right"]))]
        if not opposite and not related and key not in seeds["unpaired_notes"]:
            raise ValueError(f"Adjective candidate has neither a pair nor a review explanation: {word['word']}")
        coverage.append({"word_id": word["id"], "word": word["word"], "initial_evidence": initial[word["id"]], "source_levels": levels_by_word[word["id"]],
                         "opposite_pair_ids": opposite, "related_pair_ids": related, "paired": bool(opposite or related),
                         "note": seeds["unpaired_notes"].get(key) if not opposite or not related else None})
    summary = {"initial_adjective_candidates": len(initial), "opposite_pairs": sum(pair["group"] == "opposites" for pair in pairs),
               "related_pairs": sum(pair["group"] == "related" for pair in pairs), "stronger_degree_pairs": sum(pair["relation_type"] == "stronger_degree" for pair in pairs),
               "paired_initial_candidates": sum(item["paired"] for item in coverage), "unpaired_initial_candidates": sum(not item["paired"] for item in coverage),
               "proposed_additions": len(proposals),
               "additional_existing_adjective_entries": len({side["word_id"] for pair in pairs for side in (pair["left"], pair["right"]) if side["word_id"] and side["word_id"] not in initial})}
    return {"schema_version": "1.0", "summary": summary, "policy": seeds["policy"],
            "groups": {name: [pair for pair in pairs if pair["group"] == name] for name in ("opposites", "related")},
            "proposed_additions": sorted(proposals.values(), key=lambda item: item["normalized_word"]), "coverage": coverage,
            "sources": {"curation": "adjective-pair-seeds.json", "wordnet_snapshot": "sources/adjective-wordnet-evidence.json",
                        "wordnet_url": support["source_url"], "wordnet_license": "sources/WORDNET-3.0-LICENSE.txt"}}


SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE words (id TEXT PRIMARY KEY, word TEXT NOT NULL, normalized_word TEXT NOT NULL UNIQUE,
  lexical_type TEXT NOT NULL, display_forms_json TEXT NOT NULL, parts_of_speech_json TEXT NOT NULL);
CREATE TABLE topics (id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized_name TEXT NOT NULL UNIQUE);
CREATE TABLE sources (id TEXT PRIMARY KEY, kind TEXT NOT NULL, provenance_json TEXT NOT NULL);
CREATE TABLE teaching_groups (id TEXT PRIMARY KEY, level TEXT NOT NULL, name TEXT NOT NULL, family TEXT NOT NULL,
  unit INTEGER NOT NULL CHECK(unit BETWEEN 1 AND 12), rank INTEGER NOT NULL CHECK(rank>0),
  mean_complexity REAL NOT NULL, word_order TEXT NOT NULL, source_topic_ids_json TEXT NOT NULL,
  UNIQUE(level,rank), UNIQUE(id,level,unit));
CREATE TABLE word_levels (word_id TEXT NOT NULL REFERENCES words(id), level TEXT NOT NULL
  CHECK (level IN ('A1','A1+','A2','A2+','B1','B1+','B2','B2+')), rank INTEGER NOT NULL CHECK(rank>0),
  unit INTEGER NOT NULL CHECK(unit BETWEEN 1 AND 12), block INTEGER NOT NULL CHECK(block BETWEEN 1 AND 4),
  complexity_score REAL NOT NULL CHECK(complexity_score BETWEEN 0 AND 100), complexity_json TEXT NOT NULL,
  review_status TEXT NOT NULL, review_flags_json TEXT NOT NULL,
  complexity_rank INTEGER NOT NULL CHECK(complexity_rank>0), teaching_group_id TEXT NOT NULL,
  rank_within_topic INTEGER NOT NULL CHECK(rank_within_topic>0),
  PRIMARY KEY(word_id,level), UNIQUE(level,rank), UNIQUE(level,complexity_rank), UNIQUE(teaching_group_id,rank_within_topic),
  FOREIGN KEY(teaching_group_id,level,unit) REFERENCES teaching_groups(id,level,unit), CHECK(block=(unit-1)/3+1));
CREATE TABLE word_level_topics (word_id TEXT NOT NULL, level TEXT NOT NULL, topic_id TEXT NOT NULL REFERENCES topics(id),
  PRIMARY KEY(word_id,level,topic_id), FOREIGN KEY(word_id,level) REFERENCES word_levels(word_id,level));
CREATE TABLE evidence (id TEXT PRIMARY KEY, word_id TEXT NOT NULL, level TEXT NOT NULL,
  topic_id TEXT NOT NULL REFERENCES topics(id), source_id TEXT NOT NULL REFERENCES sources(id),
  original_form TEXT NOT NULL, source_unit_id TEXT, source_progression_unit INTEGER, source_unit_title TEXT,
  source_cefr TEXT, cefr_assertion TEXT, source_review_status TEXT, details_json TEXT NOT NULL,
  FOREIGN KEY(word_id,level) REFERENCES word_levels(word_id,level));
CREATE TABLE adjective_proposals (id TEXT PRIMARY KEY, word TEXT NOT NULL, normalized_word TEXT NOT NULL UNIQUE, details_json TEXT NOT NULL);
CREATE TABLE adjective_pairs (id TEXT PRIMARY KEY, group_name TEXT NOT NULL CHECK(group_name IN ('opposites','related')),
  relation_type TEXT NOT NULL CHECK(relation_type IN ('opposite','near_synonym','stronger_degree')),
  left_word_id TEXT REFERENCES words(id), left_proposal_id TEXT REFERENCES adjective_proposals(id),
  right_word_id TEXT REFERENCES words(id), right_proposal_id TEXT REFERENCES adjective_proposals(id), details_json TEXT NOT NULL,
  CHECK((left_word_id IS NOT NULL)+(left_proposal_id IS NOT NULL)=1),
  CHECK((right_word_id IS NOT NULL)+(right_proposal_id IS NOT NULL)=1));
CREATE TABLE adjective_coverage (word_id TEXT PRIMARY KEY REFERENCES words(id), initial_evidence TEXT NOT NULL,
  opposite_pair_count INTEGER NOT NULL, related_pair_count INTEGER NOT NULL, details_json TEXT NOT NULL);
CREATE INDEX word_levels_level_unit_rank ON word_levels(level,unit,rank);
CREATE INDEX word_level_topics_lookup ON word_level_topics(level,topic_id,word_id);
CREATE INDEX evidence_word_level ON evidence(word_id,level);
CREATE INDEX evidence_source_unit ON evidence(source_unit_id,level);
CREATE VIEW vocabulary_by_level_topic_unit AS
  SELECT wl.level, wl.unit, wl.block, wl.rank, wl.complexity_score, w.id AS word_id, w.word,
    g.name AS teaching_topic, wl.rank_within_topic, wl.complexity_rank,
    t.name AS source_topic, e.source_unit_id, e.source_progression_unit, e.source_cefr,
    e.cefr_assertion, e.source_id, e.id AS evidence_id, wl.review_status
  FROM word_levels wl JOIN words w ON w.id=wl.word_id
    JOIN teaching_groups g ON g.id=wl.teaching_group_id
    JOIN evidence e ON e.word_id=wl.word_id AND e.level=wl.level JOIN topics t ON t.id=e.topic_id;
"""


def write_sqlite(path, data, manifest):
    if path.exists():
        path.unlink()
    db = sqlite3.connect(path)
    db.executescript(SCHEMA)
    db.executemany("INSERT INTO metadata VALUES (?,?)", [(key, canonical_json(value)) for key, value in manifest.items()])
    db.executemany("INSERT INTO words VALUES (?,?,?,?,?,?)", [(w["id"], w["word"], w["normalized_word"], w["lexical_type"], canonical_json(w["display_forms"]), canonical_json(w["parts_of_speech"])) for w in data["words"]])
    db.executemany("INSERT INTO topics VALUES (?,?,?)", [(t["id"], t["name"], t["normalized_name"]) for t in data["topics"]])
    db.executemany("INSERT INTO sources VALUES (?,?,?)", [(s["id"], s["kind"], canonical_json(s)) for s in data["sources"]])
    for level, document in data["levels"].items():
        for group in document["groups"]:
            db.execute("INSERT INTO teaching_groups VALUES (?,?,?,?,?,?,?,?,?)", (group["id"], level, group["name"], group["family"], group["unit"], group["rank"], group["mean_complexity"], group["word_order"], canonical_json(group["source_topic_ids"])))
        for e in document["entries"]:
            db.execute("INSERT INTO word_levels VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", (e["word_id"], level, e["rank"], e["unit"], e["block"], e["complexity"]["score"], canonical_json(e["complexity"]), e["review_status"], canonical_json(e["review_flags"]), e["complexity_rank"], e["teaching_group_id"], e["rank_within_topic"]))
            db.executemany("INSERT INTO word_level_topics VALUES (?,?,?)", [(e["word_id"], level, tid) for tid in e["topic_ids"]])
    for e in data["evidence"]:
        columns = ("id", "word_id", "level", "topic_id", "source_id", "original_form", "source_unit_id", "source_progression_unit", "source_unit_title", "source_cefr", "cefr_assertion", "source_review_status")
        details = {key: value for key, value in e.items() if key not in columns}
        db.execute("INSERT INTO evidence VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", (*[e.get(key) for key in columns], canonical_json(details)))
    adjectives = data["adjectives"]
    for item in adjectives["proposed_additions"]:
        db.execute("INSERT INTO adjective_proposals VALUES (?,?,?,?)", (item["id"], item["word"], item["normalized_word"], canonical_json(item)))
    for group, pairs in adjectives["groups"].items():
        for pair in pairs:
            db.execute("INSERT INTO adjective_pairs VALUES (?,?,?,?,?,?,?,?)", (pair["id"], group, pair["relation_type"], pair["left"]["word_id"], pair["left"]["proposal_id"], pair["right"]["word_id"], pair["right"]["proposal_id"], canonical_json(pair)))
    for item in adjectives["coverage"]:
        db.execute("INSERT INTO adjective_coverage VALUES (?,?,?,?,?)", (item["word_id"], item["initial_evidence"], len(item["opposite_pair_ids"]), len(item["related_pair_ids"]), canonical_json(item)))
    db.commit()
    if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or db.execute("PRAGMA foreign_key_check").fetchall():
        raise ValueError("SQLite integrity check failed")
    db.close()


def emit(output, data):
    policy = json.loads(TEACHING_POLICY.read_text())
    manifest = {"schema_version": "1.2", "complexity_algorithm": ALGORITHM, "teaching_policy": policy["version"],
                "unit_policy": "12 thematic units per level; complete teaching groups stay together; units ordered by mean complexity; natural sequences retained inside closed sets",
                "review_policy": "source_review_required; compilation does not approve vocabulary or verify CEFR senses",
                "counts": {"words": len(data["words"]), "level_assignments": sum(len(d["entries"]) for d in data["levels"].values()),
                           "topics": len(data["topics"]), "teaching_groups": sum(len(doc["groups"]) for doc in data["levels"].values()), "sources": len(data["sources"]), "evidence": len(data["evidence"])},
                "levels": {level: {"entries": len(doc["entries"]), "units": 12, "teaching_groups": len(doc["groups"]), "legacy_only_entries": sum("legacy_only_requires_review" in e["review_flags"] for e in doc["entries"])} for level, doc in data["levels"].items()},
                "adjective_pairs": data["adjectives"]["summary"],
                "input_fingerprints": {str(p.relative_to(ROOT)): digest(p.read_bytes()) for p in sorted([ROOT / "content/vocabulary-catalog.json", TEACHING_POLICY, ADJECTIVE_SEEDS, Path(__file__), *(ROOT / "content/games").glob("*/*.json"), *[p for p in INPUTS.iterdir() if p.is_file()]])}}
    output.mkdir(parents=True, exist_ok=True)
    for key in ("words", "topics", "sources", "units"):
        write_json(output / (key + ".json"), data[key])
    write_json(output / "teaching-groups.json", {level: document["groups"] for level, document in data["levels"].items()})
    write_json(output / "adjective-pairs.json", data["adjectives"], pretty=True)
    write_json(output / "adjective-proposals.json", data["adjectives"]["proposed_additions"], pretty=True)
    adjective_document = data["adjectives"]
    summary = adjective_document["summary"]
    adjective_lines = ["# Adjective pairs", "", f"{summary['opposite_pairs']} opposite pairs and {summary['related_pairs']} related pairs, including {summary['stronger_degree_pairs']} base-to-stronger pairs.", "",
                       "Adjectives can be reused in either group. Each sense note limits the intended meaning. Missing partners are marked **(proposed)** and have no assigned CEFR level or curriculum unit. All relations are curated drafts for linguistic review.", "",
                       "The original source-word and unit records remain linked in the JSON and SQLite database. See [coverage and proposed additions](adjective-pair-coverage.md) for unmatched words and review notes.", ""]
    for name, title in [("opposites", "Group 1: Opposite adjectives"), ("related", "Group 2: Related adjectives")]:
        adjective_lines.extend(["## " + title, ""])
        grouped = defaultdict(list)
        for pair in adjective_document["groups"][name]:
            grouped[pair["topics"][0]].append(pair)
        for topic, pairs in sorted(grouped.items()):
            adjective_lines.extend(["### " + topic, "", "| Adjective | Partner | Relationship | Sense / context |", "|---|---|---|---|"])
            for pair in pairs:
                def label(side):
                    return side["word"] + (" **(proposed)**" if side["proposal_id"] else "")
                relation = {"opposite": "opposite in this sense", "near_synonym": "similar meaning", "stronger_degree": "base → stronger"}[pair["relation_type"]]
                sense = "; ".join(pair["sense_notes"]).replace("|", "&#124;")
                adjective_lines.append(f"| {label(pair['left'])} | {label(pair['right'])} | {relation} | {sense} |")
            adjective_lines.append("")
    (output / "adjective-pairs.md").write_text("\n".join(adjective_lines), encoding="utf-8")
    coverage_lines = ["# Adjective pairing coverage", "", f"Starting pool: {summary['initial_adjective_candidates']} distinct tagged/source-topic candidates. {summary['paired_initial_candidates']} have a pair; {summary['unpaired_initial_candidates']} await a defensible sense-specific match. There are {summary['proposed_additions']} proposed missing partners.", "",
                      "A missing opposite does not make an adjective invalid. Relational adjectives and colour names do not always have useful conventional opposites. A shared topic alone is not treated as synonymy. Feeling/cause forms such as bored and boring are not treated as synonymous.", "", "## Candidates awaiting a match", "", "| Adjective | Source levels | Review note |", "|---|---|---|"]
    for item in adjective_document["coverage"]:
        if not item["paired"]:
            coverage_lines.append(f"| {item['word']} | {', '.join(item['source_levels'])} | {item['note']} |")
    coverage_lines.extend(["", "## Proposed additions", "", "These are separate proposal records, not new sourced word records. Their level and unit fields remain empty until review.", "", "| Proposed adjective or phrase | WordNet adjective lookup |", "|---|---|"])
    for item in adjective_document["proposed_additions"]:
        coverage_lines.append(f"| {item['word']} | {'reference sense available' if item['wordnet']['adjective_lookup_found'] else 'manual adjective/phrase check needed'} |")
    coverage_lines.extend(["", "Reference: [Princeton WordNet](https://wordnet.princeton.edu/). WordNet lookup establishes possible adjective senses and lexical links; it does not automatically verify the selected teaching sense or an intensity relationship. The frozen reference IDs and the upstream license are stored under `sources/`.", ""])
    (output / "adjective-pair-coverage.md").write_text("\n".join(coverage_lines), encoding="utf-8")
    write_gzip(output / "evidence.jsonl.gz", "".join(canonical_json(e) + "\n" for e in data["evidence"]))
    for level, document in data["levels"].items():
        write_json(output / "levels" / (slug(level) + ".json"), document)
        lines = [f"# {level} vocabulary", "", f"{len(document['entries'])} distinct entries in 12 thematic units. Each teaching topic stays together.", "", "Units and topics progress by average complexity. Numbers, weekdays, months and seasons use their natural order. Individual complexity scores remain available for reference; source review requirements are preserved.", ""]
        for unit in range(1, 13):
            summary = data["units"][level][unit - 1]
            lines.extend([f"## Unit {unit}: {summary['title']}", "", f"{summary['entry_count']} entries.", ""])
            for group in (group for group in document["groups"] if group["unit"] == unit):
                lines.extend([f"### {group['name']}", "", "| Rank | Word or phrase | Complexity | Review notes |", "|---:|---|---:|---|"])
                for e in (e for e in document["entries"] if e["teaching_group_id"] == group["id"]):
                    notes = "; ".join(e["review_flags"]).replace("_", " ")
                    lines.append(f"| {e['rank']} | {e['word'].replace('|', '&#124;')} | {e['complexity']['score']:.2f} | {notes} |")
                lines.append("")
        (output / "levels" / (slug(level) + ".md")).write_text("\n".join(lines), encoding="utf-8")
    overview = ["# Vocabulary units and teaching topics", "", "Complete teaching groups stay in one unit. Unit sizes vary to preserve these sets.", ""]
    for level, units in data["units"].items():
        groups = {g["id"]: g for g in data["levels"][level]["groups"]}
        overview.extend([f"## {level}", "", "| Unit | Theme | Entries | Teaching topics |", "|---:|---|---:|---|"])
        for unit in units:
            names = "; ".join(groups[gid]["name"] for gid in unit["teaching_group_ids"])
            overview.append(f"| {unit['unit']} | {unit['title']} | {unit['entry_count']} | {names} |")
        overview.append("")
    (output / "units.md").write_text("\n".join(overview), encoding="utf-8")
    write_json(output / "manifest.json", manifest, pretty=True)
    (output / "schema.sql").write_text(SCHEMA.lstrip(), encoding="utf-8")
    write_sqlite(output / "words.sqlite", data, manifest)
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture-legacy", type=Path, help="Refresh snapshots from the older Dallas Center Games folder and all local Git content revisions")
    parser.add_argument("--refresh-frequency", action="store_true", help="Refresh frozen measurements using wordfreq==3.1.1")
    parser.add_argument("--capture-adjective-evidence", type=Path, help="Capture adjective lookup evidence from a WordNet 3.0 directory containing data.adj and LICENSE")
    parser.add_argument("--check", action="store_true", help="Verify committed outputs match a deterministic rebuild, without modifying them")
    args = parser.parse_args()
    if args.check and (args.capture_legacy or args.refresh_frequency or args.capture_adjective_evidence):
        parser.error("--check cannot refresh inputs")
    if args.capture_legacy:
        capture_sources(args.capture_legacy)
    sources, raw_records = load_inputs()
    records = expanded_records(raw_records)
    if args.refresh_frequency:
        refresh_frequency(records)
    frequencies = json.loads((INPUTS / "frequency.json").read_text())["measurements"]
    data = build_data(sources, records, frequencies)
    if args.capture_adjective_evidence:
        capture_adjective_evidence(data, args.capture_adjective_evidence)
    data["adjectives"] = build_adjective_pairs(data)
    if args.check:
        with tempfile.TemporaryDirectory(prefix="dallas-vocabulary-check-") as tmp:
            directory = Path(tmp)
            manifest = emit(directory, data)
            for path in directory.rglob("*"):
                if path.is_file():
                    target = OUTPUT / path.relative_to(directory)
                    if path.suffix == ".sqlite" and target.exists():
                        def logical_digest(database):
                            db = sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)
                            checksum = hashlib.sha256()
                            for line in db.iterdump():
                                checksum.update(line.encode("utf-8"))
                            db.close()
                            return checksum.hexdigest()
                        matches = logical_digest(target) == logical_digest(path)
                    else:
                        matches = target.exists() and target.read_bytes() == path.read_bytes()
                    if not matches:
                        raise SystemExit(f"Vocabulary output is stale: {target.relative_to(ROOT)}")
    else:
        # Validate a complete build before replacing any existing artifacts.
        with tempfile.TemporaryDirectory(prefix=".vocabulary-build-", dir=OUTPUT.parent) as tmp:
            directory = Path(tmp)
            manifest = emit(directory, data)
            for path in sorted(directory.rglob("*")):
                if path.is_file():
                    target = OUTPUT / path.relative_to(directory)
                    target.parent.mkdir(parents=True, exist_ok=True)
                    path.replace(target)
    print(json.dumps({"verified" if args.check else "built": manifest["counts"], "levels": manifest["levels"], "adjective_pairs": manifest["adjective_pairs"]}, indent=2))


if __name__ == "__main__":
    main()
