#!/usr/bin/env python3
"""Build three adjective-game pools and a maximum-capacity draft set bank.

Normal builds use only Python's standard library and frozen local references.
Every set contains 3 opposite pairs, 3 related pairs, and 12 distinct words.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import random
import shutil
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[6]
VOCAB = ROOT / "backend/src/models/games/shared/content/vocabulary"
OUTPUT = VOCAB / "adjective-game"
SOURCES = OUTPUT / "sources"
POLICY = OUTPUT / "policy.json"
PAIR_SOURCE = VOCAB / "adjective-pairs.json"
PROFILE_FILES = ("cefrj-vocabulary-profile-1.5.csv", "octanove-vocabulary-profile-c1c2-1.0.csv")
REVISION = "d4e45b75b38f27b30dfc5c44d8c571aec7e7092f"
CEFR_ORDER = ("A1", "A2", "B1", "B2", "C1", "C2")


def normalized(word):
    return " ".join(word.casefold().split())


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def digest(value):
    return hashlib.sha256(value if isinstance(value, bytes) else canonical(value).encode()).hexdigest()


def pair_key(pair):
    return tuple(sorted((pair["left"]["normalized_word"], pair["right"]["normalized_word"])))


def write_json(path, value, pretty=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2 if pretty else None, separators=None if pretty else (",", ":")) + "\n", encoding="utf-8")


def capture_sources(profile_directory, frequency_file):
    SOURCES.mkdir(parents=True, exist_ok=True)
    references = []
    for name in (*PROFILE_FILES, "README.md"):
        raw = (profile_directory / name).read_bytes()
        (SOURCES / name).write_bytes(raw)
        references.append({"file": name, "sha256": digest(raw), "url": f"https://github.com/openlanguageprofiles/olp-en-cefrj/blob/{REVISION}/{name}"})
    frequency = json.loads(frequency_file.read_text())
    if frequency.get("package") != "wordfreq" or frequency.get("version") != "3.1.1":
        raise ValueError("Use frozen measurements from wordfreq==3.1.1")
    shutil.copyfile(frequency_file, SOURCES / "frequency.json")
    write_json(SOURCES / "manifest.json", {"references": references, "profile_revision": REVISION,
               "cefrj_attribution": "The CEFR-J Wordlist Version 1.5, compiled by Yukio Tono, Tokyo University of Foreign Studies; copyright Tono Laboratory at TUFS. Research/commercial use permitted with attribution.",
               "octanove_attribution": "Octanove Vocabulary Profile C1/C2 1.0, Octanove Labs; CC BY-SA 4.0.",
               "frequency_attribution": "wordfreq 3.1.1 by Robyn Speer; frequency measurements and derived numerical data CC BY-SA 4.0; see ../../sources/FREQUENCY-ATTRIBUTION.md."}, True)


def load_profiles():
    manifest = json.loads((SOURCES / "manifest.json").read_text())
    references = defaultdict(list)
    for name in PROFILE_FILES:
        provenance = next(r for r in manifest["references"] if r["file"] == name)
        raw = (SOURCES / name).read_bytes()
        if digest(raw) != provenance["sha256"]:
            raise ValueError(f"Profile fingerprint mismatch: {name}")
        for number, row in enumerate(csv.DictReader(io.StringIO(raw.decode("utf-8"))), 2):
            if row["pos"] != "adjective":
                continue
            for form in row["headword"].split("/"):
                references[normalized(form)].append({"cefr": row["CEFR"], "source_file": name, "row": number,
                                                     "original_headword": row["headword"], "url": provenance["url"]})
    return references


def classify_pairs(document, policy, profiles, frequencies):
    band_order = [band["id"] for band in policy["bands"]]
    overrides = {tuple(sorted(normalized(w) for w in row["words"])): row for row in policy["overrides"]}
    member_ratings = {}

    def rate_word(word):
        if word in member_ratings:
            return member_ratings[word]
        if word not in frequencies:
            raise ValueError(f"Missing frozen word frequency: {word}")
        refs = profiles.get(word, [])
        if refs:
            # Lowest reference label is an accessible headword use, not proof
            # that every sense in a teaching pair has that same level.
            level = min((r["cefr"] for r in refs), key=CEFR_ORDER.index)
            result = {"band": policy["reference_tiers"][level], "basis": "reference_headword_guidance", "reference_cefr": level,
                      "references": refs, "zipf": frequencies[word]}
        else:
            base_refs = []
            for prefix in ("un", "dis", "in", "im", "ir"):
                if word.startswith(prefix) and profiles.get(word[len(prefix):]):
                    base_refs = profiles[word[len(prefix):]]
                    break
            if base_refs:
                level = min((r["cefr"] for r in base_refs), key=CEFR_ORDER.index)
                tier = max(1, band_order.index(policy["reference_tiers"][level]))
                result = {"band": band_order[tier], "basis": "transparent_negative_prefix_estimate", "reference_cefr": None,
                          "base_references": base_refs, "zipf": frequencies[word]}
            else:
                thresholds = policy["frequency_estimate_thresholds"]
                value = frequencies[word]
                tier = 0 if value >= thresholds["pre_intermediate_minimum_zipf"] else 1 if value >= thresholds["intermediate_minimum_zipf"] else 2
                result = {"band": band_order[tier], "basis": "frequency_based_game_estimate", "reference_cefr": None, "zipf": value}
        member_ratings[word] = result
        return result

    pools = {band: {"opposites": [], "related": []} for band in band_order}
    seen = set()
    for group, pairs in document["groups"].items():
        for original in pairs:
            key = pair_key(original)
            if key in seen:
                raise ValueError("Resolve duplicate unordered pair identities before constructing a global three-use bank")
            seen.add(key)
            ratings = [rate_word(word) for word in key]
            tier = max(band_order.index(rating["band"]) for rating in ratings)
            override = overrides.get(key)
            if override:
                tier = band_order.index(override["band"])
            band = band_order[tier]
            pair = dict(original, game_band=band, global_pair_key=" | ".join(key),
                        game_difficulty={"status": "draft_game_tier_requires_review", "word_guidance": {word: rate_word(word) for word in key},
                                         "editorial_override": override, "policy": policy["tier_policy"]})
            pools[band][group].append(pair)
    unknown_overrides = set(overrides) - seen
    if unknown_overrides:
        raise ValueError(f"Teaching overrides refer to nonexistent pairs: {unknown_overrides}")
    return pools, member_ratings


def capacity_upper_bound(pools, maximum_uses=3):
    opposite = len({pair_key(p) for p in pools["opposites"]})
    related = len({pair_key(p) for p in pools["related"]})
    identities = {pair_key(p) for pairs in pools.values() for p in pairs}
    return min(opposite * maximum_uses // 3, related * maximum_uses // 3, len(identities) * maximum_uses // 6)


def pack_bank(pools, target, seed, maximum_uses=3):
    """Construct target sets, first scheduling the scarcer relation group.

    A successful construction at the capacity upper bound proves maximality.
    Failure of this bounded heuristic is never represented as a proof.
    """
    if target == 0:
        return []
    rng = random.Random(seed)
    scarce = min(("opposites", "related"), key=lambda group: (len(pools[group]), group))
    other = "related" if scarce == "opposites" else "opposites"
    scarce_pairs = pools[scarce]
    degrees = Counter(word for pair in scarce_pairs for word in pair_key(pair))
    items = [pair for pair in scarce_pairs for _ in range(maximum_uses)]
    # Constrained/high-degree words are placed before isolated pairs.
    items.sort(key=lambda pair: (-max(degrees[w] for w in pair_key(pair)), -sum(degrees[w] for w in pair_key(pair)), rng.random()))
    items = items[:target * 3]
    bins = [{"pairs": [], "words": set()} for _ in range(target)]
    for pair in items:
        words = set(pair_key(pair))
        eligible = [b for b in bins if len(b["pairs"]) < 3 and not b["words"] & words]
        if not eligible:
            return None
        chosen = min(eligible, key=lambda b: (len(b["pairs"]), rng.random()))
        chosen["pairs"].append(pair)
        chosen["words"].update(words)
    if any(len(b["pairs"]) != 3 for b in bins):
        return None
    remaining = Counter({pair_key(pair): maximum_uses for pair in pools[other]})
    # Shared/reversed identities, even in another relation group, spend the
    # same global allowance rather than starting a separate counter.
    for b in bins:
        for pair in b["pairs"]:
            if pair_key(pair) in remaining:
                remaining[pair_key(pair)] -= 1
    bins.sort(key=lambda b: (sum(not b["words"] & set(pair_key(p)) for p in pools[other]), rng.random()))
    used_boards, result = set(), []
    for b in bins:
        selected = []

        def choose(used_words):
            if len(selected) == 3:
                return tuple(sorted(used_words)) not in used_boards
            candidates = [p for p in pools[other] if remaining[pair_key(p)] > 0 and not set(pair_key(p)) & used_words]
            candidates.sort(key=lambda p: (-remaining[pair_key(p)], rng.random()))
            # Diverse pools make the first few branches sufficient; cap only
            # this attempt, then restart with a deterministic alternative seed.
            for pair in candidates[:min(24, len(candidates))]:
                key = pair_key(pair)
                remaining[key] -= 1
                selected.append(pair)
                if choose(used_words | set(key)):
                    return True
                selected.pop()
                remaining[key] += 1
            return False

        if not choose(set(b["words"])):
            return None
        pairs = b["pairs"] + selected
        board = tuple(sorted(word for pair in pairs for word in pair_key(pair)))
        if len(board) != 12 or len(set(board)) != 12 or board in used_boards:
            return None
        used_boards.add(board)
        result.append({"opposites": [p["id"] for p in pairs if p["group"] == "opposites"],
                       "related": [p["id"] for p in pairs if p["group"] == "related"], "normalized_words": list(board)})
    return result


def validate_sets(sets, pairs, policy):
    """Validate globally across all bands, counting words independently of IDs."""
    index = {p["id"]: p for p in pairs}
    uses, boards, ids = Counter(), set(), set()
    for item in sets:
        if item["id"] in ids:
            raise ValueError("Duplicate set ID")
        ids.add(item["id"])
        selected = []
        for group in ("opposites", "related"):
            if len(item[group]) != policy["pairs_per_group_per_set"]:
                raise ValueError("A set requires three opposite pairs and three related pairs")
            for pid in item[group]:
                pair = index[pid]
                if pair["group"] != group or pair["game_band"] != item["band"]:
                    raise ValueError("A pair belongs to the wrong group or game band")
                selected.append(pair)
        words = [word for pair in selected for word in pair_key(pair)]
        if len(words) != policy["distinct_words_per_set"] or len(set(words)) != len(words):
            raise ValueError("A set must contain 12 different words")
        board = tuple(sorted(words))
        if board in boards:
            raise ValueError("Reordered copies of the same 12-word board are not new sets")
        boards.add(board)
        if sorted(item["normalized_words"]) != list(board):
            raise ValueError("The exported board does not match its six pairs")
        uses.update(pair_key(pair) for pair in selected)
    if any(count > policy["maximum_uses_per_pair_in_bank"] for count in uses.values()):
        raise ValueError("A pair was used more than three times in the entire bank")
    return uses


def set_id(band, item):
    solution = sorted(item["opposites"]) + sorted(item["related"])
    return "adj_set_" + digest({"band": band, "pairs": solution})[:20]


def schedule_related_pairs(sets, pair_index, required):
    """Fit each new pair into a distinct existing slot without shifting the other slots."""
    boards = {tuple(item["normalized_words"]) for item in sets}
    replaced = []
    for pair in required:
        for slot, item in enumerate(sets):
            if slot in replaced:
                continue
            for position, old_id in enumerate(item["related"]):
                kept = set(item["normalized_words"]) - set(pair_key(pair_index[old_id]))
                board = tuple(sorted(kept | set(pair_key(pair))))
                if len(board) != len(item["normalized_words"]) or board in boards:
                    continue
                boards.remove(tuple(item["normalized_words"]))
                boards.add(board)
                item["related"][position] = pair["id"]
                item["normalized_words"] = list(board)
                replaced.append(slot)
                break
            else:
                continue
            break
        else:
            raise ValueError(f"Could not schedule required related pair: {pair_key(pair)}")
    return sorted(replaced)


def build():
    policy = json.loads(POLICY.read_text())
    source = json.loads(PAIR_SOURCE.read_text())
    profiles = load_profiles()
    frequencies = json.loads((SOURCES / "frequency.json").read_text())["measurements"]
    pools, ratings = classify_pairs(source, policy, profiles, frequencies)
    all_pairs = [p for groups in pools.values() for pairs in groups.values() for p in pairs]
    pair_index = {pair["id"]: pair for pair in all_pairs}
    related_by_key = {pair_key(pair): pair for pair in all_pairs if pair["group"] == "related"}
    required = [related_by_key[tuple(sorted(map(normalized, words)))] for words in policy.get("required_related_pairs", [])]
    required_ids = {pair["id"] for pair in required}
    bands, all_sets = {}, []
    replaced_indexes = {}
    for band_index, band in enumerate(policy["bands"]):
        key = band["id"]
        upper = capacity_upper_bound(pools[key], policy["maximum_uses_per_pair_in_bank"])
        baseline = {"opposites": pools[key]["opposites"], "related": [p for p in pools[key]["related"] if p["id"] not in required_ids]}
        generated, used_seed = None, None
        for attempt in range(800):
            used_seed = 20261118 + band_index * 10000 + attempt
            generated = pack_bank(baseline, upper, used_seed, policy["maximum_uses_per_pair_in_bank"])
            if generated is not None:
                break
        if generated is None:
            raise ValueError(f"Could not attain the {key} upper bound of {upper}; no maximum is claimed. Review the packing constraints.")
        generated.sort(key=lambda item: set_id(key, item))
        replaced_indexes[key] = schedule_related_pairs(generated, pair_index, [p for p in required if p["game_band"] == key])
        result = []
        for item in generated:
            sid = set_id(key, item)
            item.update(id=sid, band=key, available_from_level=band["available_from_level"], status="draft_requires_content_review")
            labels = {side["normalized_word"]: {"word": side["word"], "word_id": side["word_id"], "proposal_id": side["proposal_id"], "status": side["status"]}
                      for pid in item["opposites"] + item["related"] for side in (pair_index[pid]["left"], pair_index[pid]["right"])}
            item["words"] = [labels[word] for word in item["normalized_words"]]
            random.Random(sid).shuffle(item["words"])
            result.append(item)
        all_sets.extend(result)
        bands[key] = {**band, "pair_counts": {group: len(pairs) for group, pairs in pools[key].items()},
                      "maximum_sets": upper, "constructed_sets": len(result), "maximum_verified_by_construction": len(result) == upper,
                      "construction_seed": used_seed, "pairs": pools[key], "sets": result}
    uses = validate_sets(all_sets, all_pairs, policy)
    inputs = [POLICY, PAIR_SOURCE, Path(__file__), *[p for p in SOURCES.iterdir() if p.is_file()]]
    summary = {"schema_version": "1.0", "review_status": "draft_game_bank_requires_linguistic_and_difficulty_review", "policy": policy,
               "total_pairs": len(all_pairs), "total_sets": len(all_sets), "maximum_pair_uses_observed": max(uses.values(), default=0),
               "set_revision": {"version": policy.get("set_revision", 0), "replaced_indexes": replaced_indexes},
               "bands": {key: {field: value for field, value in document.items() if field not in ("pairs", "sets")} for key, document in bands.items()},
               "unused_pair_ids": sorted(p["id"] for p in all_pairs if not uses[pair_key(p)]),
               "pair_use_counts": {p["id"]: uses[pair_key(p)] for p in all_pairs},
               "input_fingerprints": {str(p.relative_to(ROOT)): digest(p.read_bytes()) for p in sorted(inputs)}}
    return summary, bands, ratings


def emit(output, summary, bands, ratings):
    output.mkdir(parents=True, exist_ok=True)
    write_json(output / "manifest.json", summary, True)
    write_json(output / "set-revision.json", summary["set_revision"], True)
    write_json(output / "word-difficulty-guidance.json", ratings, True)
    overview = ["# Adjective game set bank", "", "Each set has **3 opposite pairs + 3 related pairs = 12 different words**. A pair may appear **at most 3 times across the entire bank**; reversing it does not create a new identity. Word order and alternative pairings do not create duplicate 12-word boards.", "",
                "| Game group | Available from | Opposite pairs | Related pairs | Maximum complete sets |", "|---|---|---:|---:|---:|"]
    for key, document in bands.items():
        write_json(output / (key + ".json"), document)
        counts = document["pair_counts"]
        overview.append(f"| [{document['name']}]({key}.md) | {document['available_from_level']} | {counts['opposites']} | {counts['related']} | {document['maximum_sets']} |")
        lines = ["# " + document["name"], "", f"Available from **{document['available_from_level']}**. {document['maximum_sets']} complete draft sets; each has 12 distinct words, 3 opposite pairs and 3 related pairs.", "",
                 "Game difficulty is a draft whole-pair teaching classification. Proposed additions and original sense notes remain attached in the JSON. All pairs stay together; no word is relabelled as a newly verified CEFR item.", ""]
        pair_index = {p["id"]: p for ps in document["pairs"].values() for p in ps}
        for i, item in enumerate(document["sets"], 1):
            lines.extend([f"## Set {i}", "", "| Group | Pair | Sense / context |", "|---|---|---|"])
            for group in ("opposites", "related"):
                for pid in item[group]:
                    pair = pair_index[pid]
                    def label(side):
                        return side["word"] + (" **(proposed)**" if side["proposal_id"] else "")
                    arrow = " → " if pair["relation_type"] == "stronger_degree" else " ↔ " if group == "opposites" else " ≈ "
                    lines.append(f"| {'Opposite' if group == 'opposites' else 'Related'} | {label(pair['left'])}{arrow}{label(pair['right'])} | {'; '.join(pair['sense_notes']).replace('|', '&#124;')} |")
            lines.append("")
        (output / (key + ".md")).write_text("\n".join(lines), encoding="utf-8")
    overview.extend(["", f"**Total: {summary['total_sets']} different sets.** All three groups use the same global three-use limit.", "",
                     "## How the count is established", "", "Each set consumes three opposite-pair uses and three related-pair uses. With three permitted uses per pair, the upper bound in a group is the smaller of its opposite and related pair counts (also limited by total distinct pair capacity). The builder constructs that many different valid sets and validates the global use counter. Attaining this upper bound proves the reported bank capacity under these rules.", "",
                     "This is the maximum size of one bank before a pair's three-use allowance is exhausted. Many alternative banks can be generated; the figures are not counts of all mathematically possible combinations.", "",
                     "## Difficulty and review", "", "The user-defined groups unlock at B1, B2 and C1. They are game tiers rather than strict claims about the CEFR level of both adjectives. Frozen adjective reference profiles guide familiar items; missing references use documented frequency/transparent-negative-prefix estimates. Editorial overrides handle intended senses and familiar teaching scales. See `policy.json` and `word-difficulty-guidance.json`.", "",
                     "Original pair IDs, source levels, proposal IDs, sense notes and review flags are retained in each group JSON. Missing partners remain proposals. The bank is draft teaching content for review before a future game release.", "",
                     "## Rebuild", "", "```bash", "npm run build:adjective-game-bank", "npm run check:adjective-game-bank", "```", ""])
    (output / "README.md").write_text("\n".join(overview), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture-profiles", type=Path)
    parser.add_argument("--capture-frequency", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if bool(args.capture_profiles) != bool(args.capture_frequency) or args.check and args.capture_profiles:
        parser.error("Capture requires both profile directory and frozen frequency file, and cannot use --check")
    if args.capture_profiles:
        capture_sources(args.capture_profiles, args.capture_frequency)
    summary, bands, ratings = build()
    with tempfile.TemporaryDirectory(prefix=".adjective-game-build-", dir=OUTPUT.parent) as temporary:
        stage = Path(temporary)
        emit(stage, summary, bands, ratings)
        for path in sorted(stage.iterdir()):
            target = OUTPUT / path.name
            if args.check:
                if not target.exists() or target.read_bytes() != path.read_bytes():
                    raise SystemExit(f"Stale game-bank output: {target.relative_to(ROOT)}")
            else:
                path.replace(target)
    print(json.dumps({"verified" if args.check else "built": summary["total_sets"], "bands": summary["bands"]}, indent=2))


if __name__ == "__main__":
    main()
