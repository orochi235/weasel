# core.core.layers.tiles: saturation

Repeated blind reviews of the area `core.core.layers.tiles` (6 files, 522 lines) at the frozen commit
`2ff07587b0`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.16. `skulkr scour report core.core.layers.tiles` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.68 |    $0.23 |     1.4 |
|   2 | claude |        4 |   2 |        5 |   3 |   2 |        6.1 |    1.1 |    18.4% | $0.68 |    $0.27 |     1.9 |
|   3 | claude |        4 |   1 |        6 |   2 |   3 |        6.4 |    0.4 |     7.3% | $0.74 |    $0.35 |     2.0 |
|   4 | claude |        4 |   1 |        7 |   2 |   3 |        7.5 |    0.5 |     6.7% | $0.68 |    $0.40 |     1.8 |
|   5 | claude |        3 |   0 |        7 |   2 |   1 |        7.4 |    0.4 |     8.9% | $0.57 |    $0.48 |     1.5 |
|   6 | codex  |        1 |   1 |        8 |   3 |   1 |        9.3 |    1.3 |    13.9% | $0.22 |    $0.45 |     0.2 |
|   7 | codex  |        3 |   1 |        9 |   3 |   2 |       10.9 |    1.9 |    11.2% | $0.25 |    $0.43 |     0.2 |
|   8 | codex  |       11 |   7 |       16 |   9 |   3 |       27.8 |   11.8 |    24.9% | $0.51 |    $0.27 |     2.2 |
|   9 | codex  |        4 |   3 |       19 |  12 |   3 |       40.3 |   21.3 |    30.5% | $0.38 |    $0.25 |     1.4 |
|  10 | codex  |        7 |   4 |       23 |  14 |   5 |       40.6 |   17.6 |    29.5% | $0.33 |    $0.22 |     1.4 |
|  11 | codex  |        5 |   1 |       24 |  14 |   4 |       46.3 |   22.3 |    27.0% | $0.34 |    $0.22 |     1.2 |
|  12 | codex  |        5 |   1 |       25 |  14 |   5 |       43.0 |   18.0 |    24.3% | $0.30 |    $0.23 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |       10 |       14.7 |    4.7 |    18.8% |       – |
| all sources    | Chao2     |        17 |       32 |       12.0 |   13.2 |    19.5% |       – |
| claude × codex | Chapman   |         – |       25 |       43.0 |   18.0 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                               | where                                                                                                                             | first | claude | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | The draw-through cap counts stale tiles, not the screen they cover, so a stale stand-in tile draws the layer live over most of the screen                            | packages/core/src/core/layers/tileHost.ts:142 (layerFrame)                                                                        |     1 |      3 |     0 | medium   |
| D2  | A deps change is missed when one frame passes `deps` undefined between two defined lists                                                                             | packages/core/src/core/layers/tileHost.ts:110 (layerFrame)                                                                        |     1 |      5 |     5 | medium   |
| D3  | `TileHostStats.baked` counts bake attempts, not tiles baked                                                                                                          | packages/core/src/core/layers/tileHost.ts:127 (layerFrame)                                                                        |     1 |      3 |     1 | low      |
| D4  | A part-baked tile that is no longer requested stays in flight forever, so the canvas never stops drawing frames                                                      | packages/core/src/core/layers/tileHost.ts:119 (layerFrame); packages/core/src/core/layers/tileSplit.ts:113 (createTileBakes.bake) |     2 |      3 |     2 | medium   |
| D5  | A part bake is discarded whenever another tile ranks first in a later frame, so a costly tile may never finish during a steady pan                                   | packages/core/src/core/layers/tileSplit.ts:98 (createTileBakes.bake)                                                              |     2 |      2 |     0 | medium   |
| D6  | `TileHostStats.bakeMs` times the whole pyramid frame rather than just the baking                                                                                     | packages/core/src/core/layers/tileHost.ts:123 (createTileHost layerFrame)                                                         |     3 |      1 |     0 | low      |
| D7  | `TileBudgetOptions.tiles: 0` is ignored: the first tiled layer still bakes one tile a frame                                                                          | packages/core/src/core/layers/tileHost.ts:127-129 (layerFrame)                                                                    |     4 |      1 |     0 | low      |
| D8  | Drawing live through a stale coarse tile keeps the finer fading-in quad over the same area, so translucent content is painted twice                                  | packages/core/src/core/layers/tileHost.ts:148 (layerFrame)                                                                        |     6 |      0 |     2 | medium   |
| D9  | Splitting the byte budget evenly per layer, with no fallback when a layer's visible tiles exceed its share, lets resident tile textures exceed the canvas-wide limit | packages/core/src/core/layers/tileHost.ts:89 (createTileHost)                                                                     |     7 |      0 |     2 | medium   |
| D10 | Live edits drawn through a stale ancestor that supplies several quads can erase unrelated regions                                                                    | packages/core/src/core/layers/tileHost.ts:141 (layerFrame)                                                                        |     8 |      0 |     1 | medium   |
| D11 | A bake restarted after an edit is still treated as carrying pre-edit pixels                                                                                          | packages/core/src/core/layers/tileHost.ts:117 (layerFrame)                                                                        |     8 |      0 |     1 | medium   |
| D12 | Tile memory stats count scratch targets that are released before the frame ends                                                                                      | packages/core/src/core/layers/tileHost.ts:173 (endFrame)                                                                          |     8 |      0 |     1 | low      |
| D13 | Replacing a scene's damage source can keep the previous scene's cached tile pixels                                                                                   | packages/core/src/core/layers/tileHost.ts:102 (pyramidFor)                                                                        |     8 |      0 |     1 | medium   |
| D14 | A damage feed shared across layers is drained by the first reader, so later layers miss invalidations                                                                | packages/core/src/core/layers/tileHost.ts:114 (layerFrame)                                                                        |     8 |      0 |     1 | medium   |
| D15 | A split bake whose finish step fails can leave its owned GPU scratch target unreleased                                                                               | packages/core/src/core/layers/tileSplit.ts:139 (createTileBakes)                                                                  |     8 |      0 |     1 | medium   |
| D16 | With small tile sizes, empty regions are sent through the partial-bake draw path                                                                                     | packages/core/src/core/layers/tileSplit.ts:116 (createTileBakes)                                                                  |     8 |      0 |     1 | low      |
| D17 | Tile host keeps its original pyramid with stale maxLevel/fadeMs/bounds after a layer update with the same id and tile size                                           | packages/core/src/core/layers/tileHost.ts:88                                                                                      |     – |      0 |     0 | medium   |
| D18 | A part-baked tile is canceled by the next tile requested in the same frame, so a tile that needs parts can restart forever                                           | packages/core/src/core/layers/tileSplit.ts:100 (createTileBakes → bake)                                                           |     – |      0 |     0 | high     |
| D19 | Each tiled layer gets the whole byte budget, so the canvas-wide memory bound multiplies by the number of tiled layers                                                | packages/core/src/core/layers/tileHost.ts:103 (createTileHost → pyramidFor)                                                       |     – |      0 |     0 | medium   |
| D20 | A draw that throws partway through a part-baked tile drops that part, and the tile later finishes with a hole                                                        | packages/core/src/core/layers/tileSplit.ts:113 (createTileBakes → bake)                                                           |     – |      0 |     0 | medium   |
| D21 | Damage that touches only a tile's gutter does not cancel that tile's part bake, so the bake can finish with stale content                                            | packages/core/src/core/layers/tileSplit.ts:135 (damaged)                                                                          |     – |      0 |     0 | low      |
| D22 | Live draw-through during an edit paints over the stale tile instead of replacing it, so moved or deleted content ghosts                                              | packages/core/src/core/layers/tileHost.ts:148 (createTileHost → layerFrame)                                                       |     – |      0 |     0 | medium   |
| D23 | Per-frame tile time budget is exceeded by one tile plus FLOOR_MS for each extra tiled layer                                                                          | packages/core/src/core/layers/tileHost.ts:131 (createTileHost → layerFrame)                                                       |     – |      0 |     0 | low      |
| D24 | Tile bakes omit the plane flag that live drawing receives                                                                                                            | packages/core/src/core/layers/tileSplit.ts:113 (drawn)                                                                            |     9 |      0 |     4 | medium   |
| D25 | An explicit undefined budget field overrides its documented default                                                                                                  | packages/core/src/core/layers/tileHost.ts:67 (shareOf)                                                                            |     9 |      0 |     4 | medium   |
| D26 | Tile planning time can let another bake start after the shared deadline                                                                                              | packages/core/src/core/layers/tileHost.ts:173 (layerFrame)                                                                        |     9 |      0 |     1 | medium   |
| D27 | The first busy layer can indefinitely starve later layers of bakes                                                                                                   | packages/core/src/core/layers/tileHost.ts:165 (layerFrame)                                                                        |    10 |      0 |     2 | medium   |
| D28 | A later layer gets the first-bake time allowance again                                                                                                               | packages/core/src/core/layers/tileSplit.ts:157 (bake)                                                                             |    10 |      0 |     1 | medium   |
| D29 | Finer stand-in quads are omitted from the stand-in count                                                                                                             | packages/core/src/core/layers/tileQuads.ts:64 (tileCommandsFor)                                                                   |    10 |      0 |     1 | low      |
| D30 | A pending split bake requests frames even when baking is paused                                                                                                      | packages/core/src/core/layers/tileHost.ts:178 (layerFrame)                                                                        |    10 |      0 |     2 | low      |
| D31 | An unstarted tile bake can be recorded as edited mid-bake                                                                                                            | packages/core/src/core/layers/tileSplit.ts:144 (bake)                                                                             |    11 |      0 |     1 | low      |
| D32 | Non-bake work uses up the shared bake time allowance                                                                                                                 | packages/core/src/core/layers/tileHost.ts:163 (layerFrame)                                                                        |    12 |      0 |     1 | medium   |
