# font.outline.tables: saturation

Repeated blind reviews of the area `font.outline.tables` (10 files, 927 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr ledger report font.outline.tables` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.2 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.41 |    $0.05 |     1.2 |
|   3 | codex  |        9 |   2 |       13 |   6 |   7 |       14.7 |    1.7 |    13.8% | $0.39 |    $0.07 |     1.3 |
|   4 | codex  |        5 |   5 |       18 |  11 |   7 |       24.5 |    6.5 |    30.9% | $0.38 |    $0.07 |     2.4 |
|   5 | codex  |        6 |   3 |       21 |  11 |  10 |       25.8 |    4.8 |    24.4% | $0.38 |    $0.08 |     2.3 |
|   6 | codex  |        7 |   3 |       24 |  13 |   8 |       32.8 |    8.8 |    27.5% | $0.37 |    $0.09 |     2.2 |
|   7 | codex  |        6 |   1 |       25 |  12 |  10 |       31.2 |    6.2 |    21.3% | $0.40 |    $0.10 |     3.1 |
|   8 | codex  |        5 |   2 |       27 |  14 |   9 |       36.5 |    9.5 |    24.1% | $0.41 |    $0.11 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       26.8 |   12.8 |    24.5% |       – |
| all sources | Chao2     |        14 |       31 |        8.0 |   11.9 |    25.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                 | where                                                                                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | checkCff does quadratic work when many FDArray Font DICTs share one Private DICT's Subrs INDEX, rereading it each time | packages/font/src/outline/cffCheck.ts:52 (checkCff)                                                                        |     – |     0 | low      |
| D2  | Pairs kerned only under a language-specific LangSys get kerned in default text                                         | packages/font/src/outline/gposKerning.ts:286 (pairKerning), packages/font/src/outline/gposKerning.ts:116 (lookupIndexSets) |     – |     0 | low      |
| D3  | GPOS ScriptList records sharing one Script table multiply LangSys iteration past the work budget                       | packages/font/src/outline/gposKerning.ts:124 (lookupIndexSets)                                                             |     – |     0 | medium   |
| D4  | Unclosed contour before a relative move is left open, so stroked glyphs lose their closing edge                        | packages/font/src/outline/closeContours.ts:19                                                                              |     1 |     1 | low      |
| D5  | GPOS reader's work budget never counts subtables, so a small GPOS can still hang or exhaust memory in pairSubtables    | packages/font/src/outline/gposKerning.ts:191 (pairSubtables)                                                               |     – |     0 | high     |
| D6  | Closing a contour can consume an implicit lineto coordinate                                                            | packages/font/src/outline/closeContours.ts:29 (closeContours)                                                              |     2 |     2 | medium   |
| D7  | A negative CFF charset or encoding selector passes the structural check                                                | packages/font/src/outline/cffCheck.ts:50 (checkCff)                                                                        |     2 |     1 | low      |
| D8  | CFF Private DICT validation can repeat work across overlapping ranges                                                  | packages/font/src/outline/cffCheck.ts:105 (checkPrivate)                                                                   |     2 |     2 | medium   |
| D9  | The cmap guard accepts groups that map outside Unicode                                                                 | packages/font/src/outline/cmapCheck.ts:38 (checkCmap)                                                                      |     2 |     1 | low      |
| D10 | Datafork overlap detection excludes the resource length words                                                          | packages/font/src/outline/dataFork.ts:90 (sfntResources)                                                                   |     2 |     2 | low      |
| D11 | Reusing font bytes in the datafork fixture creates overlapping references                                              | packages/font/src/outline/fontFiles.fixture.ts:104 (dataFork)                                                              |     2 |     2 | low      |
| D12 | GPOS offsets can read outside the GPOS table into neighboring tables                                                   | packages/font/src/outline/gposKerning.ts:272 (tableOffset)                                                                 |     2 |     2 | medium   |
| D13 | GPOS kerning ignores lookup glyph filtering                                                                            | packages/font/src/outline/gposKerning.ts:231 (pairSubtables)                                                               |     2 |     1 | medium   |
| D14 | Variable kerning never selects a FeatureVariations substitution                                                        | packages/font/src/outline/gposKerning.ts:54 (readPairKerning)                                                              |     2 |     2 | low      |
| D15 | The GPOS parse budget does not cover the lookup walks repeated on each kerning cache miss                              | packages/font/src/outline/gposKerning.ts:84 (readPairKerning)                                                              |     2 |     2 | medium   |
| D16 | A truncated GPOS list bypasses the parse work budget                                                                   | packages/font/src/outline/gposKerning.ts:67 (readPairKerning)                                                              |     3 |     1 | medium   |
| D17 | A data fork with padding before its resource map is not recognized as a datafork font                                  | packages/font/src/outline/dataFork.ts:39 (isDataForkFont)                                                                  |     3 |     1 | low      |
| D18 | Leading whitespace in a glyph path makes closeContours insert a close command before the first moveto                  | packages/font/src/outline/closeContours.ts:17 (closeContours)                                                              |     4 |     1 | medium   |
| D19 | Font embedding can return null while a replacement registration is still loading                                       | packages/font/src/outline/fontEmbedding.ts:13 (fontEmbedding)                                                              |     4 |     5 | medium   |
| D20 | The collection fixture places the second member and its tables at unaligned offsets                                    | packages/font/src/outline/fontFiles.fixture.ts:115 (collectionOf)                                                          |     4 |     5 | low      |
| D21 | A truncated cmap glyph array passes the check and can map letters to unrelated glyphs                                  | packages/font/src/outline/cmapCheck.ts:25 (checkCmap)                                                                      |     4 |     4 | medium   |
| D22 | A feature variation that switches kerning off can bring legacy kerning back                                            | packages/font/src/outline/gposKerning.ts:107 (readPairKerning)                                                             |     4 |     2 | medium   |
| D23 | CFF validation accepts a truncated custom charset                                                                      | packages/font/src/outline/cffCheck.ts:52 (checkCff)                                                                        |     5 |     1 | low      |
| D24 | A truncated GPOS extension target suppresses otherwise usable legacy kerning                                           | packages/font/src/outline/gposKerning.ts:276 (pairSubtables)                                                               |     5 |     1 | medium   |
| D25 | CFF2 fonts can pass preflight and then exhaust the INDEX budget on shared subroutines                                  | packages/font/src/outline/cffCheck.ts:110 (checkPrivate)                                                                   |     5 |     3 | low      |
| D26 | The CFF2 check accepts a font whose FDSelect is truncated                                                              | packages/font/src/outline/cffCheck.ts:75 (checkCff2)                                                                       |     6 |     1 | low      |
| D27 | A truncated class pair record can mask a later valid kerning subtable                                                  | packages/font/src/outline/gposPairValue.ts:59 (pairValue)                                                                  |     6 |     2 | low      |
| D28 | Outline precision documentation incorrectly says the path reader rejects exponents                                     | packages/font/src/outline/OutlineFace.ts:102 (OUTLINE_PRECISION)                                                           |     6 |     1 | low      |
| D29 | An empty default kern feature activates lookups that no feature references                                             | packages/font/src/outline/gposKerning.ts:155 (lookupIndexSets)                                                             |     7 |     1 | low      |
| D30 | The cmap check accepts segment and group arrays that extend past their own subtable                                    | packages/font/src/outline/cmapCheck.ts:26 (checkCmap)                                                                      |     8 |     1 | low      |
| D31 | A truncated resource map is reported as an empty font fork                                                             | packages/font/src/outline/dataFork.ts:65 (sfntResources)                                                                   |     8 |     1 | low      |
