# font.outline.tables: saturation

Repeated blind reviews of the area `font.outline.tables` (8 files, 927 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report font.outline.tables` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |         5 |        4 |        4.4 |    0.4 |    17.8% |       – |
| all sources | Chao2     |         7 |        5 |        1.0 |    1.3 |    27.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                 | where                                                                                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | checkCff does quadratic work when many FDArray Font DICTs share one Private DICT's Subrs INDEX, rereading it each time | packages/font/src/outline/cffCheck.ts:52 (checkCff)                                                                        |     – |     0 | low      |
| D2  | Pairs kerned only under a language-specific LangSys get kerned in default text                                         | packages/font/src/outline/gposKerning.ts:286 (pairKerning), packages/font/src/outline/gposKerning.ts:116 (lookupIndexSets) |     – |     0 | low      |
| D3  | GPOS ScriptList records sharing one Script table multiply LangSys iteration past the work budget                       | packages/font/src/outline/gposKerning.ts:124 (lookupIndexSets)                                                             |     – |     0 | medium   |
| D4  | Unclosed contour before a relative move is left open, so stroked glyphs lose their closing edge                        | packages/font/src/outline/closeContours.ts:19                                                                              |     1 |     1 | low      |
| D5  | GPOS reader's work budget never counts subtables, so a small GPOS can still hang or exhaust memory in pairSubtables    | packages/font/src/outline/gposKerning.ts:191 (pairSubtables)                                                               |     – |     0 | high     |
