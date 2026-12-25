# text.runs: saturation

Repeated blind reviews of the area `text.runs` (10 files, 1686 lines) at the frozen commit
`7a0954af86`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D13 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report text.runs` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.39 |    $0.04 |     1.7 |
|   2 | codex  |        7 |   2 |       11 |   6 |   5 |       12.8 |    1.8 |    14.1% | $0.32 |    $0.07 |     1.2 |
|   3 | codex  |        8 |   1 |       12 |   5 |   2 |       16.2 |    4.2 |    14.9% | $0.33 |    $0.09 |     1.4 |
|   4 | codex  |        7 |   1 |       13 |   5 |   3 |       16.1 |    3.1 |    11.5% | $0.34 |    $0.11 |     1.4 |
|   5 | codex  |       10 |   2 |       15 |   5 |   4 |       17.5 |    2.5 |     8.7% | $0.36 |    $0.12 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        11 |       26 |       42.4 |   16.4 |    17.0% |       – |
| all sources | Chao2     |        11 |       26 |        5.0 |   16.4 |    17.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                      | where                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Turkish lowercase of I + combining dot above split across same-lang styled runs yields dotless i + dot instead of i, because piecesOf drops the contextual mapping when an empty piece opens the second run | packages/text/src/runs/textTransform.ts:114 (piecesOf)                 |     – |     0 | medium   |
| D2  | Fallback serialization discards neutral delimiters that can preserve style transitions                                                                                                                      | packages/text/src/runs/delimiterRuns.ts:88 (toggleSpellings)           |     – |     0 | low      |
| D3  | A selection of different bold weights toggles bold on instead of off                                                                                                                                        | packages/text/src/runs/effectiveRangeStyle.ts:21 (rangeWeight)         |     – |     0 | medium   |
| D4  | An explicit no-fill run and inherited no-fill report mixed paint                                                                                                                                            | packages/text/src/runs/inheritedStyle.ts:29 (inheritedValue)           |     – |     0 | medium   |
| D5  | Rejoining a surrogate pair across an empty mapped run shifts source offsets                                                                                                                                 | packages/text/src/runs/codePointCuts.ts:46 (rejoinSplitPairs)          |     – |     0 | low      |
| D6  | An unused long marker can stall fallback serialization of short text                                                                                                                                        | packages/text/src/runs/delimiterRuns.ts:86 (toggleSpellings)           |     – |     0 | low      |
| D7  | A relative font size reads back as the unscaled node size.                                                                                                                                                  | packages/text/src/runs/effectiveRangeStyle.ts:64 (effectiveRangeStyle) |     – |     0 | medium   |
| D8  | Markdown fitting discards styles that can be reached and closed through neighboring runs.                                                                                                                   | packages/text/src/runs/delimiterRuns.ts:150 (fittedMarkdown)           |     – |     0 | medium   |
| D9  | Markdown fitting stops before reaching valid spellings in a five-flag grammar.                                                                                                                              | packages/text/src/runs/delimiterRuns.ts:95 (toggleSpellings)           |     – |     0 | low      |
| D10 | Layout leaves mapped surrogate halves split when the low half spans multiple source units.                                                                                                                  | packages/text/src/runs/codePointCuts.ts:49 (rejoinSplitPairs)          |     – |     0 | low      |
| D11 | Turning Bold off can overwrite a run's existing regular weight.                                                                                                                                             | packages/text/src/runs/flagRange.ts:83 (setFlagOverRange)              |     – |     0 | medium   |
| D12 | Effective range style drops inherited screen-pixel units.                                                                                                                                                   | packages/text/src/runs/effectiveRangeStyle.ts:64 (effectiveRangeStyle) |     – |     0 | medium   |
| D13 | Range inspection reports styling from the discarded half of a split emoji                                                                                                                                   | packages/text/src/runs/rangeStyle.ts:142 (styleAtRange)                |     1 |     5 | low      |
| D14 | A selection of different regular weights shows an indeterminate Bold state                                                                                                                                  | packages/text/src/runs/effectiveRangeStyle.ts:54 (rangeWeight)         |     1 |     5 | medium   |
| D15 | Clearing an explicit weight can leave the Bold preset armed                                                                                                                                                 | packages/text/src/runs/rangeStyle.ts:198 (supersededKey)               |     1 |     1 | low      |
| D16 | Adding a different-language run breaks contextual casing within an existing run                                                                                                                             | packages/text/src/runs/textTransform.ts:189 (transformRunTexts)        |     1 |     5 | medium   |
| D17 | Lithuanian synthetic small caps retain a dot that uppercasing removes                                                                                                                                       | packages/text/src/runs/smallCaps.ts:86 (smallCapsText)                 |     1 |     5 | medium   |
| D18 | A redundant scale of one makes a uniform font size read as mixed                                                                                                                                            | packages/text/src/runs/effectiveRangeStyle.ts:74 (inheritedSize)       |     1 |     2 | medium   |
| D19 | Removing Bold across a split emoji can overwrite the high run's regular weight                                                                                                                              | packages/text/src/runs/flagRange.ts:71 (unboldOverRange)               |     1 |     5 | low      |
| D20 | Removing Bold repeatedly scans and clones the entire rich-text document                                                                                                                                     | packages/text/src/runs/flagRange.ts:71 (unboldOverRange)               |     1 |     2 | medium   |
| D21 | Small-caps resolution ignores the shaper used for layout                                                                                                                                                    | packages/text/src/runs/resolveRuns.ts:248 (resolveRunsInto)            |     1 |     1 | medium   |
| D22 | Mixed bold flags can report mixed weight when every run renders at 700                                                                                                                                      | packages/text/src/runs/effectiveRangeStyle.ts:54 (rangeWeight)         |     2 |     1 | low      |
| D23 | Capitalize skips titlecase forms of uppercase digraphs                                                                                                                                                      | packages/text/src/runs/textTransform.ts:223 (transformRunTexts)        |     2 |     3 | low      |
| D24 | Casing of text with no language tag changes with the runtime locale                                                                                                                                         | packages/text/src/runs/textTransform.ts:197 (transformRunTexts)        |     3 |     2 | medium   |
| D25 | Superscript size reads mixed across runs whose faces use the same script scale                                                                                                                              | packages/text/src/runs/effectiveRangeStyle.ts:81 (inheritedSize)       |     4 |     2 | medium   |
| D26 | Clearing script over an empty range removes script inheritance                                                                                                                                              | packages/text/src/runs/flagRange.ts:139 (clearScriptOverRange)         |     5 |     1 | medium   |
| D27 | An inherited empty fill and an explicit no-fill read as mixed paint                                                                                                                                         | packages/text/src/runs/inheritedStyle.ts:38 (inheritedValue)           |     5 |     1 | low      |
