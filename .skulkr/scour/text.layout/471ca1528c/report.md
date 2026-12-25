# text.layout: saturation

Repeated blind reviews of the area `text.layout` (33 files, 4610 lines) at the frozen commit
`471ca1528c`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.15. `skulkr scour report text.layout` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $2.36 |    $0.79 |     6.3 |
|   2 | claude |        6 |   5 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $2.71 |    $0.63 |     7.4 |
|   3 | claude |        3 |   2 |       10 |   9 |   0 |       34.0 |   24.0 |    66.7% | $1.74 |    $0.68 |     7.7 |
|   4 | claude |        3 |   2 |       12 |  10 |   1 |       28.9 |   16.9 |    62.5% | $2.95 |    $0.81 |    13.9 |
|   5 | claude |        1 |   0 |       12 |   9 |   2 |       28.2 |   16.2 |    50.6% | $1.55 |    $0.94 |     6.6 |
|   6 | claude |        5 |   1 |       13 |   8 |   3 |       21.9 |    8.9 |    33.1% | $2.65 |    $1.07 |     7.1 |
|   7 | codex  |        1 |   1 |       14 |   9 |   3 |       25.6 |   11.6 |    36.8% | $0.24 |    $1.01 |     0.1 |
|   8 | codex  |        0 |   0 |       14 |   9 |   3 |       25.8 |   11.8 |    37.4% | $0.14 |    $1.02 |     0.2 |
|   9 | codex  |        7 |   6 |       20 |  14 |   4 |       41.8 |   21.8 |    45.1% | $0.49 |    $0.74 |     1.8 |
|  10 | codex  |        9 |   5 |       25 |  16 |   6 |       44.2 |   19.2 |    38.9% | $0.44 |    $0.61 |     1.5 |
|  11 | codex  |       12 |   4 |       29 |  16 |   7 |       45.6 |   16.6 |    29.4% | $0.51 |    $0.54 |     1.9 |
|  12 | codex  |        7 |   1 |       30 |  17 |   5 |       56.5 |   26.5 |    28.8% | $0.42 |    $0.54 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       17 |       33.2 |   16.2 |    23.8% |       – |
| all sources    | Chao2     |        12 |       30 |       12.0 |  221.0 |    88.0% |       – |
| claude × codex | Chapman   |         – |       30 |      251.0 |  221.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                                                                      | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Line-breaking and measuring scratch grows to the longest text ever laid out and keeps its entries alive                                  | packages/text/src/layout/layoutLines.ts:83 (module `sum`, `tabs`, `broken`), packages/text/src/layout/layoutRuns.ts:200 (`ENTRIES`, `CPS`) |     1 |      4 |     0 | low      |
| D2  | A blank line in a right-to-left paragraph aligns as left-to-right under `direction: 'auto'`                                              | packages/text/src/layout/layoutRuns.ts:244 (layoutRuns, `reads`)                                                                           |     1 |      3 |     0 | low      |
| D3  | Justify widens only U+0020, so gaps of no-break space stay narrow                                                                        | packages/text/src/layout/layoutLines.ts:228 (wordGaps)                                                                                     |     1 |      2 |     0 | low      |
| D4  | LB20a does not hold a word-initial hyphen before a Hebrew letter                                                                         | packages/text/src/layout/lineBreak/lineBreaks.ts:186 (decide)                                                                              |     2 |      2 |     0 | low      |
| D5  | Recycled LayoutColumns in the spare pool keep every line box of the layout they held alive                                               | packages/text/src/layout/layoutColumns.ts:93 (LayoutColumns.recycle)                                                                       |     2 |      2 |     0 | low      |
| D6  | The array pool never evicts, so sizes nobody requests again fill it and block it permanently                                             | packages/text/src/layout/arrayPool.ts:48 (give)                                                                                            |     2 |      1 |     0 | low      |
| D7  | The RTL-without-engine warning misses N'Ko, Samaritan and Mandaic                                                                        | packages/text/src/layout/bidiRegistry.ts:68 (RTL_BLOCKS)                                                                                   |     2 |      1 |     0 | low      |
| D8  | The shaping-without-engine warning misses Mandaic                                                                                        | packages/text/src/layout/shaperRegistry.ts:83 (SHAPED_BLOCKS)                                                                              |     2 |      1 |     0 | low      |
| D9  | evictRunsForRefill blanks only the last structural entry a runs array filled, so other entries keep comparing against the refilled array | packages/text/src/layout/layoutCache.ts:270 (evictRunsForRefill)                                                                           |     3 |      1 |     0 | medium   |
| D10 | registerTallFont leaves global.fetch stubbed when the registration throws                                                                | packages/text/src/layout/testing/fontFixtures.ts:39 (registerTallFont)                                                                     |     3 |      1 |     0 | low      |
| D11 | evictRuns leaves the entry's painting keyed on the runs it drops, so a later key built from a refilled array can match stale painting    | packages/text/src/layout/layoutCache.ts:221 (evictRuns)                                                                                    |     4 |      1 |     0 | low      |
| D12 | The array pool never deletes an emptied bucket, so its map grows with every distinct length ever handed back                             | packages/text/src/layout/arrayPool.ts:39 (take / give)                                                                                     |     4 |      1 |     0 | low      |
| D13 | Underline, strikethrough and overline extend across a wrapped line's trailing spaces, past the aligned edge                              | packages/text/src/layout/decorationMetrics.ts:120 (lineDecorations, `add`)                                                                 |     6 |      1 |     0 | medium   |
| D14 | A line broken at a soft hyphen can exceed the wrap width once the visible hyphen is drawn                                                | packages/text/src/layout/lineBreak/wrapLines.ts:135                                                                                        |     7 |      0 |     5 | medium   |
| D15 | Mixed-direction kerning can leave a line box wider or narrower than its cells                                                            | packages/text/src/layout/layoutLines.ts:309 (placeLine)                                                                                    |     9 |      0 |     1 | medium   |
| D16 | Glyph positioning that changes only the advance is discarded on atlas faces                                                              | packages/text/src/layout/shapedRuns.ts:107 (isPlain)                                                                                       |     9 |      0 |     4 | medium   |
| D17 | A text stroke can disappear when the outline threshold is omitted                                                                        | packages/text/src/layout/paintRuns.ts:148 (glyphOutlineD)                                                                                  |     9 |      0 |     2 | medium   |
| D18 | A terminal hard break loses the empty line after it                                                                                      | packages/text/src/layout/lineBreak/wrapLines.ts:160 (wrapAt)                                                                               |     9 |      0 |     1 | medium   |
| D19 | A nested layout from a registered engine overwrites the outer layout                                                                     | packages/text/src/layout/layoutRuns.ts:245 (layoutRuns)                                                                                    |     9 |      0 |     4 | medium   |
| D20 | A long sequence of flag emoji makes line-break analysis quadratic                                                                        | packages/text/src/layout/lineBreak/lineBreaks.ts:257 (decide)                                                                              |     9 |      0 |     3 | low      |
| D21 | A long paste of bidi formatting characters can throw during layout                                                                       | packages/text/src/layout/bidiLines.ts:121 (restoreRemoved)                                                                                 |    10 |      0 |     3 | low      |
| D22 | Dictionary segmentation retains every language tag seen for the process lifetime                                                         | packages/text/src/layout/lineBreak/wordBreaks.ts:21 (wordSegmenter)                                                                        |    10 |      0 |     3 | low      |
| D23 | Justification shifts later text off its tab stops                                                                                        | packages/text/src/layout/layoutLines.ts:318 (placeLine)                                                                                    |    10 |      0 |     1 | medium   |
| D24 | A discretionary hyphen changes line metrics when it falls back to another face                                                           | packages/text/src/layout/layoutLines.ts:155 (breakLines)                                                                                   |    10 |      0 |     1 | low      |
| D25 | Rejoining an earlier paint group changes overlap order                                                                                   | packages/text/src/layout/paintGroups.ts:54 (groupFor)                                                                                      |    10 |      0 |     2 | medium   |
| D26 | Tight line heights can produce a taller line box than requested                                                                          | packages/text/src/layout/layoutLines.ts:179 (breakLines)                                                                                   |    11 |      0 |     1 | medium   |
| D27 | A caller can corrupt later outline bounds by mutating the returned box                                                                   | packages/text/src/layout/inkReach.ts:42 (outlineReach)                                                                                     |    11 |      0 |     1 | medium   |
| D28 | Changing only a letter's color can break Arabic joining                                                                                  | packages/text/src/layout/layoutEntries.ts:135 (measureRuns)                                                                                |    11 |      0 |     1 | medium   |
| D29 | Wrapping tabular text repeatedly scans tabs on earlier lines                                                                             | packages/text/src/layout/tabStops.ts:45 (widthWithTabs)                                                                                    |    11 |      0 |     1 | medium   |
| D30 | Soft hyphens interrupt visible kerning between their neighbours even when they stay invisible                                            | packages/text/src/layout/layoutLines.ts:309 (placeLine)                                                                                    |    12 |      0 |     1 | low      |
