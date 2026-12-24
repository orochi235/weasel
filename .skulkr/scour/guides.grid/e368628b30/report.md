# guides.grid: saturation

Repeated blind reviews of the area `guides.grid` (13 files, 996 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report guides.grid` rewrites this file from the ledger.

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
|   7 | codex  |        1 |   1 |        8 |   3 |   2 |        9.9 |    1.9 |    11.7% | $0.15 |    $0.61 |     0.1 |
|   8 | codex  |       10 |   9 |       17 |  11 |   3 |       34.6 |   17.6 |    32.9% | $0.33 |    $0.31 |     1.6 |
|   9 | codex  |        6 |   2 |       19 |  10 |   5 |       27.9 |    8.9 |    24.0% | $0.27 |    $0.29 |     1.1 |
|  10 | codex  |        6 |   0 |       19 |   8 |   4 |       26.2 |    7.2 |    16.7% | $0.28 |    $0.30 |     1.3 |
|  11 | codex  |        5 |   1 |       20 |   8 |   5 |       25.8 |    5.8 |    14.8% | $0.25 |    $0.30 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       13 |       17.8 |    4.8 |    17.1% |       – |
| all sources    | Chao2     |        11 |       20 |       11.0 |   35.0 |    63.6% |       – |
| codex × claude | Chapman   |         – |       20 |       55.0 |   35.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                     | where                                                                                                                      | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Even-odd clip built from parent and all child outlines re-exposes the root grid where two child regions overlap                                            | packages/guides/src/grid/layer.ts:140                                                                                      |     1 |     1 |      4 | medium   |
| D2  | cellOf does not check for a safe-integer index or distinct edges, so it returns a zero-width numbered cell at large coordinates                            | packages/guides/src/grid/axes.ts:148 (cellOf)                                                                              |     1 |     1 |      0 | low      |
| D3  | A tagged grid spacing whose unit a container's scope lacks throws out of every grid read inside that container                                             | packages/guides/src/grid/reading.ts:43 (gridLines), via containerLines/scopeSpacing at reading.ts:50                       |     2 |     0 |      1 | medium   |
| D4  | Where regions overlap or overhang, hit-testing (regionAt) picks a different region than the one paint draws on top                                         | packages/guides/src/grid/regions.ts:108 (regionAt)                                                                         |     2 |     0 |      4 | medium   |
| D5  | The development warning's dedupe set grows without bound                                                                                                   | packages/guides/src/grid/axes.ts:57 (warnInvalid)                                                                          |     2 |     0 |      5 | low      |
| D6  | A grid preset with bounds draws its lines starting at the bounds' corner but snaps to a lattice anchored at (0, 0), so snapped points miss the drawn lines | packages/guides/src/grid/preset.ts:22 (createGridPreset)                                                                   |     4 |     0 |      2 | medium   |
| D7  | A cell highlighted inside a region is not clipped to the region's outline and spills past it                                                               | packages/guides/src/grid/pointToGridCell.ts:60 (pointToGridCell / cellIn)                                                  |     5 |     0 |      2 | low      |
| D8  | A highlighted edge cell inside a grid region is not clipped to the region's outline, so the highlight spills onto canvas where that grid does not draw     | packages/guides/src/grid/pointToGridCell.ts (cellIn); packages/guides/src/grid/cellHighlight.ts (createCellHighlightLayer) |     7 |     5 |      0 | medium   |
| D9  | linesIn given a reversed interval can return a periodic grid line instead of none                                                                          | packages/guides/src/grid/axes.ts:128 (linesIn)                                                                             |     8 |     1 |      0 | low      |
| D10 | Rotated and skewed regions can draw grid lines beyond their explicit bounds                                                                                | packages/guides/src/grid/layer.ts:198 (regionLattice)                                                                      |     8 |     4 |      0 | medium   |
| D11 | Where sibling regions overlap, both siblings' grids are drawn although hit testing selects only the later one                                              | packages/guides/src/grid/layer.ts:102 (createGridLayer)                                                                    |     8 |     4 |      0 | medium   |
| D12 | A child region spanning a concave notch in its parent leaves the outer grid drawn underneath it                                                            | packages/guides/src/grid/layer.ts:153 (holesIn)                                                                            |     8 |     3 |      0 | medium   |
| D13 | Pointer capture keeps the grid cell hover active while the pointer is outside the element                                                                  | packages/guides/src/grid/useGridCellHover.ts:95 (useGridCellHover)                                                         |     8 |     2 |      0 | medium   |
| D14 | A touch ending can clear a hover that belongs to the mouse                                                                                                 | packages/guides/src/grid/useGridCellHover.ts:141 (listen)                                                                  |     8 |     1 |      0 | low      |
| D15 | The presence of a distant region changes how the root grid is clipped at its bounds                                                                        | packages/guides/src/grid/layer.ts:94 (createGridLayer)                                                                     |     8 |     1 |      0 | low      |
| D16 | A single-line range leaves snapping active on an axis that is entirely invisible                                                                           | packages/guides/src/grid/lattice.ts:50 (lattice)                                                                           |     8 |     1 |      0 | medium   |
| D17 | linesInChain accepts an empty scope chain and then dereferences its missing root                                                                           | packages/guides/src/grid/reading.ts:48 (linesInChain)                                                                      |     8 |     1 |      0 | low      |
| D18 | Fractional accent and subdivision counts draw lines between their intended grid positions                                                                  | packages/guides/src/grid/lattice.ts:72 (lattice)                                                                           |     9 |     2 |      0 | low      |
| D19 | Hover can keep highlighting a cell after the canvas moves away from a stationary pointer                                                                   | packages/guides/src/grid/useGridCellHover.ts:95 (useGridCellHover)                                                         |     9 |     2 |      0 | low      |
| D20 | Panning changes which explicit grid lines survive thinning                                                                                                 | packages/guides/src/grid/lattice.ts:87 (lattice)                                                                           |    11 |     1 |      0 | low      |
