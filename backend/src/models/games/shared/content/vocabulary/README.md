# Dallas unified word database

Open [words.sqlite](words.sqlite) for the full relational database. It contains 4,293 distinct entries and 7,074 level assignments, organized into 12 thematic units per level. Complete teaching groups stay together: numbers 0–10 in numeric order, weekdays Monday–Sunday, and months January–December.

Browse the [unit and topic overview](units.md), or the full lists: [A1](levels/a1.md), [A1+](levels/a1-plus.md), [A2](levels/a2.md), [A2+](levels/a2-plus.md), [B1](levels/b1.md), [B1+](levels/b1-plus.md), [B2](levels/b2.md), [B2+](levels/b2-plus.md). Matching `.json` files provide teaching groups, complexity scores, and evidence references.

The [adjective pair activities](adjective-pairs.md) contain two overlapping groups: opposite pairs and related pairs, including base-to-stronger adjectives. Missing partners are marked **proposed** and stored separately from the sourced vocabulary. See the [coverage report](adjective-pair-coverage.md) for unmatched candidates and proposed additions.

The [future adjective-game bank](adjective-game/README.md) organizes these pairs into **Pre-intermediate (B1 access)**, **Intermediate (B2 access)**, and **Advanced (C1 access)**. Every set contains 3 opposite pairs and 3 related pairs, with 12 different words. Pair reuse is capped at three across the entire bank.

Complexity orders whole units and topic groups. Individual scores remain available as an independent `complexity_rank`; they do not split a teaching set. Unit sizes vary to preserve topics.

Original book units, source pages, version origins, and review statuses remain in the source evidence. New complexity units are separate from original source units. Uncertain topic matches and legacy-only material are marked for review.

See [the full guide](../../docs/UNIFIED-VOCABULARY.md) for the schema, source coverage, complexity formula, query examples, and rebuild commands. The [manifest](manifest.json) records current counts and input fingerprints.
