# Adjective game set bank

Each set has **3 opposite pairs + 3 related pairs = 12 different words**. A pair may appear **at most 3 times across the entire bank**; reversing it does not create a new identity. Word order and alternative pairings do not create duplicate 12-word boards.

| Game group | Available from | Opposite pairs | Related pairs | Maximum complete sets |
|---|---|---:|---:|---:|
| [Pre-intermediate](pre-intermediate.md) | B1 | 110 | 143 | 110 |
| [Intermediate](intermediate.md) | B2 | 85 | 171 | 85 |
| [Advanced](advanced.md) | C1 | 18 | 65 | 18 |

**Total: 213 different sets.** All three groups use the same global three-use limit.

## How the count is established

Each set consumes three opposite-pair uses and three related-pair uses. With three permitted uses per pair, the upper bound in a group is the smaller of its opposite and related pair counts (also limited by total distinct pair capacity). The builder constructs that many different valid sets and validates the global use counter. Attaining this upper bound proves the reported bank capacity under these rules.

This is the maximum size of one bank before a pair's three-use allowance is exhausted. Many alternative banks can be generated; the figures are not counts of all mathematically possible combinations.

## Difficulty and review

The user-defined groups unlock at B1, B2 and C1. They are game tiers rather than strict claims about the CEFR level of both adjectives. Frozen adjective reference profiles guide familiar items; missing references use documented frequency/transparent-negative-prefix estimates. Editorial overrides handle intended senses and familiar teaching scales. See `policy.json` and `word-difficulty-guidance.json`.

Original pair IDs, source levels, proposal IDs, sense notes and review flags are retained in each group JSON. Missing partners remain proposals. The bank is draft teaching content for review before a future game release.

## Rebuild

```bash
npm run build:adjective-game-bank
npm run check:adjective-game-bank
```
