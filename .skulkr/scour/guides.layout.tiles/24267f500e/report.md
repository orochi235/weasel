# guides.layout.tiles: saturation

Repeated blind reviews of the area `guides.layout.tiles` (5 files, 835 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (12.5%). The next defect should cost about $0.12. `skulkr scour report guides.layout.tiles` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.20 |    $0.03 |     1.7 |
|   3 | codex  |        9 |   5 |       12 |   8 |   4 |       17.3 |    5.3 |    33.3% | $0.19 |    $0.03 |     1.6 |
|   4 | codex  |       10 |   2 |       14 |   5 |   6 |       15.6 |    1.6 |    10.7% | $0.23 |    $0.05 |     1.8 |
|   5 | codex  |       11 |   3 |       17 |   6 |   4 |       20.6 |    3.6 |    11.8% | $0.21 |    $0.05 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       17 |       20.8 |    3.8 |    12.5% |       – |
| all sources | Chao2     |         6 |       17 |        5.0 |    3.8 |    12.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                                   | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Mixed resident and incoming tile drops can discard a valid swap target in a full grid that allows overflow. | packages/guides/src/layout/strategies/tileDrop.ts (tileDropOf, tileOffers, displacedBy) |     1 |     1 | medium   |
| D2  | Decimal grid spacing can omit a point on the container edge.                                                | packages/guides/src/layout/strategies/snapPoint.ts:62 (buildPoints)                     |     2 |     4 | low      |
| D3  | A layout stub map returns inherited properties as strategies.                                               | packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts:105 (makeCtx)          |     2 |     3 | low      |
| D4  | A container resized below its grid gaps gets negative-sized children.                                       | packages/guides/src/layout/strategies/tileCells.ts:57 (tileGridOf)                      |     2 |     4 | medium   |
| D5  | A mixed selection can change the pitch midway through a growing-grid drop.                                  | packages/guides/src/layout/strategies/tileGrid.ts:268 (getDropTargets)                  |     2 |     3 | medium   |
| D6  | Large declared tile counts can hang drop enumeration.                                                       | packages/guides/src/layout/strategies/tileGrid.ts:128 (offeredCells)                    |     2 |     4 | low      |
| D7  | An internal drop can put two children in one occupied cell when the dragged child has no source cell.       | packages/guides/src/layout/strategies/tileGrid.ts:105 (computeSwap)                     |     2 |     2 | medium   |
| D8  | Dense snap grids can omit the snap point under the pointer.                                                 | packages/guides/src/layout/strategies/snapPoint.ts:99 (getDropTargets)                  |     3 |     2 | medium   |
| D9  | A full reject grid can offer a drop that the arrival hook rolls back.                                       | packages/guides/src/layout/strategies/tileGrid.ts:269 (getDropTargets)                  |     3 |     2 | medium   |
| D10 | Test fixture scene lookups can return inherited prototype properties as scene data.                         | packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts:78 (makeScene)         |     3 |     3 | low      |
| D11 | Cross-container tile drops apply the placement transform twice to the committed pose.                       | packages/guides/src/layout/strategies/tileGrid.ts:161 (placeArrivals)                   |     3 |     3 | medium   |
| D12 | Positive finite spacing can overflow grid indices and leave a dense snap grid empty.                        | packages/guides/src/layout/strategies/snapPoint.ts:30 (gridRange)                       |     3 |     1 | low      |
| D13 | Customizing only centerOf can cause a slots layout to undo its own ordering.                                | packages/guides/src/layout/strategies/slots.ts:51 (slots)                               |     4 |     1 | low      |
| D14 | A fractional tile origin can be classified outside the cell that generated it.                              | packages/guides/src/layout/strategies/tileCells.ts:68 (tileGridOf.indexOf)              |     4 |     2 | low      |
| D15 | Resizing a row of slots can reverse the existing order                                                      | packages/guides/src/layout/strategies/slots.ts:63 (slots, order)                        |     5 |     1 | medium   |
| D16 | Shrinking a tile grid can move children to different cells                                                  | packages/guides/src/layout/strategies/tileGrid.ts:259 (tileGrid, childPoses)            |     5 |     1 | medium   |
| D17 | Scrolling extent can exclude occupied overflow rows                                                         | packages/guides/src/layout/strategies/tileGrid.ts:320 (tileGrid, contentExtent)         |     5 |     1 | medium   |
