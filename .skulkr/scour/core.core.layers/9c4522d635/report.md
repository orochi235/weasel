# core.core.layers: saturation

Repeated blind reviews of the area `core.core.layers` (13 files, 1186 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.34). The next defect should cost about $3.11. `skulkr scour report core.core.layers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.2 |
|   2 | claude |        5 |   3 |        6 |   4 |   2 |        8.0 |    2.0 |    25.0% | $1.03 |    $0.20 |     1.5 |
|   3 | claude |        5 |   2 |        8 |   4 |   3 |        9.8 |    1.8 |    17.6% | $0.57 |    $0.22 |     1.4 |
|   4 | claude |        6 |   2 |       10 |   4 |   4 |       11.5 |    1.5 |    12.6% | $0.63 |    $0.24 |     1.9 |
|   5 | claude |        5 |   0 |       10 |   2 |   4 |       10.4 |    0.4 |     4.2% | $0.55 |    $0.30 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        9 |        9.1 |    0.1 |     1.1% |       – |
| all sources    | Chao2     |         5 |       10 |       10.4 |    0.4 |     4.2% |       – |
| codex × claude | Chapman   |         – |       10 |       12.3 |    2.3 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                | where                                                                       | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Hiding a gated tiled layer without its own deps leaves cached tiles visible while hit testing is disabled                             | packages/core/src/core/layers/gateLayer.ts:20                               |     1 |     1 |      2 | medium   |
| D2  | Tile host keeps its original pyramid with stale maxLevel/fadeMs/bounds after a layer update with the same id and tile size            | packages/core/src/core/layers/tileHost.ts:88                                |     1 |     1 |      4 | medium   |
| D3  | Composed redraw source leaks earlier listeners when a later subscribe throws, and skips later unsubscribes when an earlier one throws | packages/core/src/core/layers/redrawSource.ts:14                            |     1 |     1 |      0 | low      |
| D4  | A part-baked tile is canceled by the next tile requested in the same frame, so a tile that needs parts can restart forever            | packages/core/src/core/layers/tileSplit.ts:100 (createTileBakes → bake)     |     2 |     0 |      3 | high     |
| D5  | Each tiled layer gets the whole byte budget, so the canvas-wide memory bound multiplies by the number of tiled layers                 | packages/core/src/core/layers/tileHost.ts:103 (createTileHost → pyramidFor) |     2 |     0 |      3 | medium   |
| D6  | A draw that throws partway through a part-baked tile drops that part, and the tile later finishes with a hole                         | packages/core/src/core/layers/tileSplit.ts:113 (createTileBakes → bake)     |     2 |     0 |      2 | medium   |
| D7  | A screen-space layer with `tiles` reports an error on every frame when a tile host is present, yet draws normally without one         | packages/core/src/core/layers/render.ts:282 (drawTiledLayer)                |     3 |     0 |      2 | low      |
| D8  | Damage that touches only a tile's gutter does not cancel that tile's part bake, so the bake can finish with stale content             | packages/core/src/core/layers/tileSplit.ts:135 (damaged)                    |     3 |     0 |      2 | low      |
| D9  | Live draw-through during an edit paints over the stale tile instead of replacing it, so moved or deleted content ghosts               | packages/core/src/core/layers/tileHost.ts:148 (createTileHost → layerFrame) |     4 |     0 |      1 | medium   |
| D10 | Per-frame tile time budget is exceeded by one tile plus FLOOR_MS for each extra tiled layer                                           | packages/core/src/core/layers/tileHost.ts:131 (createTileHost → layerFrame) |     4 |     0 |      2 | low      |
