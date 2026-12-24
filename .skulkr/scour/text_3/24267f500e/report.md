# text_3: saturation

Repeated blind reviews of the area `text_3` (1 file, 829 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: the next defect would cost about $0.32, over the limit of $0.29 (4× the $0.07 going rate). The next defect should cost about $0.32. `skulkr scour report text_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.2 |
|   2 | codex  |        7 |   7 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.18 |    $0.03 |     1.4 |
|   3 | codex  |        6 |   1 |        8 |   3 |   5 |        8.6 |    0.6 |     8.7% | $0.27 |    $0.06 |     2.5 |
|   4 | codex  |        7 |   2 |       10 |   5 |   0 |       17.5 |    7.5 |    21.4% | $0.22 |    $0.07 |     2.3 |
|   5 | codex  |        9 |   3 |       13 |   7 |   1 |       21.4 |    8.4 |    22.5% | $0.22 |    $0.07 |     2.2 |
|   6 | codex  |       10 |   3 |       16 |   9 |   1 |       31.0 |   15.0 |    22.1% | $0.26 |    $0.07 |     2.2 |
|   7 | codex  |        3 |   3 |       19 |  12 |   1 |       47.3 |   28.3 |    27.8% | $0.26 |    $0.07 |     0.9 |
|   8 | codex  |        2 |   0 |       19 |  10 |   3 |       33.6 |   14.6 |    20.9% | $0.26 |    $0.09 |     0.9 |
|   9 | codex  |        2 |   0 |       19 |  10 |   1 |       39.0 |   20.0 |    21.2% | $0.25 |    $0.10 |     0.6 |
|  10 | codex  |        2 |   0 |       19 |   9 |   2 |       37.2 |   18.2 |    17.9% | $0.24 |    $0.11 |     0.7 |
|  11 | codex  |        2 |   2 |       21 |  11 |   2 |       48.5 |   27.5 |    21.2% | $0.26 |    $0.12 |     0.9 |
|  12 | codex  |        2 |   1 |       22 |  11 |   3 |       40.5 |   18.5 |    20.2% | $0.26 |    $0.12 |     0.9 |
|  13 | codex  |        3 |   1 |       23 |  10 |   5 |       32.2 |    9.2 |    16.8% | $0.24 |    $0.13 |     0.8 |
|  14 | codex  |        1 |   0 |       23 |  10 |   4 |       34.6 |   11.6 |    16.8% | $0.24 |    $0.14 |     0.8 |
|  15 | codex  |        2 |   0 |       23 |  10 |   3 |       38.6 |   15.6 |    16.5% | $0.25 |    $0.15 |     0.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        4 |        4.0 |    0.0 |     6.7% |       – |
| all sources | Chao2     |        16 |       23 |       15.0 |   15.6 |    16.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                  | where                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Parsing a long delimiter streak takes quadratic time                                                                    | packages/text/src/runs.ts:315 (readRuns)                               |     2 |     5 | medium   |
| D2  | Serialization drops styles that can be expressed by combining multi-flag markers                                        | packages/text/src/runs.ts:256 (spelled)                                |     2 |     5 | medium   |
| D3  | Fallback serialization discards neutral delimiters that can preserve style transitions                                  | packages/text/src/runs/delimiterRuns.ts:88 (toggleSpellings)           |     2 |     3 | low      |
| D4  | A selection of different bold weights toggles bold on instead of off                                                    | packages/text/src/runs/effectiveRangeStyle.ts:21 (rangeWeight)         |     2 |     5 | medium   |
| D5  | An explicit no-fill run and inherited no-fill report mixed paint                                                        | packages/text/src/runs/inheritedStyle.ts:29 (inheritedValue)           |     2 |     5 | medium   |
| D6  | Rejoining a surrogate pair across an empty mapped run shifts source offsets                                             | packages/text/src/runs/codePointCuts.ts:46 (rejoinSplitPairs)          |     2 |     1 | low      |
| D7  | An unused long marker can stall fallback serialization of short text                                                    | packages/text/src/runs/delimiterRuns.ts:86 (toggleSpellings)           |     2 |     5 | low      |
| D8  | Markdown serialization can insert markers between the two halves of an emoji's surrogate pair, leaving invalid Unicode. | packages/text/src/runs.ts:242 (runsToMarkdown)                         |     3 |     2 | low      |
| D9  | A relative font size reads back as the unscaled node size.                                                              | packages/text/src/runs/effectiveRangeStyle.ts:64 (effectiveRangeStyle) |     4 |     1 | medium   |
| D10 | An unmatched italic opener turns later balanced bold-italic spans into literal markup.                                  | packages/text/src/runs.ts:274 (markdownToRuns)                         |     4 |     1 | medium   |
| D11 | Markdown fitting discards styles that can be reached and closed through neighboring runs.                               | packages/text/src/runs/delimiterRuns.ts:150 (fittedMarkdown)           |     5 |     1 | medium   |
| D12 | Markdown fitting stops before reaching valid spellings in a five-flag grammar.                                          | packages/text/src/runs/delimiterRuns.ts:95 (toggleSpellings)           |     5 |     1 | low      |
| D13 | Layout leaves mapped surrogate halves split when the low half spans multiple source units.                              | packages/text/src/runs/codePointCuts.ts:49 (rejoinSplitPairs)          |     5 |     1 | low      |
| D14 | Repairing unmatched Markdown markers repeatedly parses the whole input.                                                 | packages/text/src/runs.ts:275 (markdownToRuns)                         |     6 |     1 | medium   |
| D15 | Turning Bold off can overwrite a run's existing regular weight.                                                         | packages/text/src/runs/flagRange.ts:83 (setFlagOverRange)              |     6 |     1 | medium   |
| D16 | Effective range style drops inherited screen-pixel units.                                                               | packages/text/src/runs/effectiveRangeStyle.ts:64 (effectiveRangeStyle) |     6 |     1 | medium   |
| D17 | Fallback serialization adds italic to an unstyled span to preserve styling elsewhere                                    | packages/text/src/runs.ts:251 (runsToMarkdown)                         |     7 |     2 | medium   |
| D18 | Duplicate delimiter definitions silently make one marker unreadable                                                     | packages/text/src/runs.ts:147 (RunGrammar)                             |     7 |     4 | low      |
| D19 | Markdown can make text bold when an explicit weight makes it regular                                                    | packages/text/src/runs.ts:186 (flagsOf)                                |     7 |     3 | medium   |
| D20 | Escaped delimiters make the writer drop styling from more visible text than necessary                                   | packages/text/src/runs.ts:255 (runsToMarkdown)                         |    11 |     4 | low      |
| D21 | The writer drops styling that could be preserved by splitting an italic run                                             | packages/text/src/runs.ts:253 (runsToMarkdown)                         |    11 |     2 | low      |
| D22 | A flag repeated in a custom marker's flags list cancels itself, so the marker applies no style                          | packages/text/src/runs.ts:137 (RunMarker.flags)                        |    12 |     3 | low      |
| D23 | A custom newline delimiter consumes line breaks promised as literal text                                                | packages/text/src/runs.ts:271 (markdownToRuns)                         |    13 |     1 | low      |
