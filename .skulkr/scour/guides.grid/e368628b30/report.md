# guides.grid: saturation

Repeated blind reviews of the area `guides.grid` (12 files, 996 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.73. `skulkr scour report guides.grid` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        3 |   3 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $1.30 |    $0.29 |     3.2 |
|   3 | claude |        3 |   0 |        5 |   2 |   2 |        5.7 |    0.7 |    11.1% | $0.92 |    $0.48 |     1.7 |
|   4 | claude |        3 |   1 |        6 |   3 |   0 |        8.3 |    2.3 |    17.3% | $0.61 |    $0.50 |     2.0 |
|   5 | claude |        4 |   1 |        7 |   3 |   1 |        8.2 |    1.2 |    15.1% | $0.52 |    $0.50 |     1.6 |
|   6 | claude |        4 |   0 |        7 |   2 |   2 |        7.8 |    0.8 |     7.1% | $1.25 |    $0.68 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |         6 |        7 |        6.0 |    2.5 |    26.3% |       – |
| codex × claude | Chapman   |         – |        7 |        9.5 |    2.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                     | where                                                                                                | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Even-odd clip built from parent and all child outlines re-exposes the root grid where two child regions overlap                                            | packages/guides/src/grid/layer.ts:140                                                                |     1 |     1 |      4 | medium   |
| D2  | cellOf does not check for a safe-integer index or distinct edges, so it returns a zero-width numbered cell at large coordinates                            | packages/guides/src/grid/axes.ts:148 (cellOf)                                                        |     1 |     1 |      0 | low      |
| D3  | A tagged grid spacing whose unit a container's scope lacks throws out of every grid read inside that container                                             | packages/guides/src/grid/reading.ts:43 (gridLines), via containerLines/scopeSpacing at reading.ts:50 |     2 |     0 |      1 | medium   |
| D4  | Where regions overlap or overhang, hit-testing (regionAt) picks a different region than the one paint draws on top                                         | packages/guides/src/grid/regions.ts:108 (regionAt)                                                   |     2 |     0 |      4 | medium   |
| D5  | The development warning's dedupe set grows without bound                                                                                                   | packages/guides/src/grid/axes.ts:57 (warnInvalid)                                                    |     2 |     0 |      5 | low      |
| D6  | A grid preset with bounds draws its lines starting at the bounds' corner but snaps to a lattice anchored at (0, 0), so snapped points miss the drawn lines | packages/guides/src/grid/preset.ts:22 (createGridPreset)                                             |     4 |     0 |      2 | medium   |
| D7  | A cell highlighted inside a region is not clipped to the region's outline and spills past it                                                               | packages/guides/src/grid/pointToGridCell.ts:60 (pointToGridCell / cellIn)                            |     5 |     0 |      2 | low      |
