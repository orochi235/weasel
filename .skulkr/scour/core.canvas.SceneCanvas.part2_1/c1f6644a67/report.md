# core.canvas.SceneCanvas.part2_1: saturation

Repeated blind reviews of the area `core.canvas.SceneCanvas.part2_1` (24 files, 1998 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.72). The next defect should cost about $1.98. `skulkr scour report core.canvas.SceneCanvas.part2_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.98 |    $0.33 |     2.0 |
|   2 | claude |        2 |   1 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.77 |    $0.44 |     2.1 |
|   3 | claude |        2 |   1 |        5 |   4 |   0 |        9.0 |    4.0 |    57.1% | $0.80 |    $0.51 |     2.1 |
|   4 | claude |        0 |   0 |        5 |   4 |   0 |        9.5 |    4.5 |    57.1% | $0.64 |    $0.64 |     2.4 |
|   5 | claude |        2 |   1 |        6 |   4 |   1 |        8.4 |    2.4 |    39.5% | $1.11 |    $0.72 |     3.2 |
|   6 | claude |        3 |   1 |        7 |   3 |   3 |        8.3 |    1.3 |    17.9% | $0.84 |    $0.74 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        0 |          – |      – |        – |       – |
| claude      | Chao2     |        27 |        7 |        8.4 |    1.4 |    23.2% |       – |
| all sources | Chao2     |        28 |        7 |        8.4 |    1.4 |    23.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                               | where                                                                                                 | first | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Preview ghost drops the copies a dragged container draws of its own children                                         | packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts:107 (drawEntry)                          |     1 |      3 | medium   |
| D2  | A complete new action keyed by its slot but with no `id` field is rejected as partial                                | packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:123 (applyActionsProp, isFull)         |     1 |      2 | low      |
| D3  | Magnification check's warned set grows with every new drawn size                                                     | packages/core/src/canvas/SceneCanvas/useMagnificationCheck.ts:20 (useMagnificationCheck)              |     1 |      2 | low      |
| D4  | A merge in `actions` built on an ancestor registry's descriptor never refreshes when that descriptor is replaced     | packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:146 (applyActionsProp) / :97 (isStale) |     2 |      1 | low      |
| D5  | A patch tool replacing a preset's unbuildable own tool warns that it is left out, and lands last instead of in place | packages/core/src/canvas/SceneCanvas/toolRegistry.ts:66 (resolveToolRegistry)                         |     3 |      1 | low      |
| D6  | A defaultActiveTool naming a preset tool dropped by insertsNothing crashes the canvas instead of falling back        | packages/core/src/canvas/SceneCanvas/useCanvasTools.ts:123 (useCanvasTools)                           |     5 |      2 | medium   |
| D7  | A departing node whose parent leaves during its glide is drawn at its local pose as though it were a world pose      | packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts:137 (draw, leaving.flatMap)            |     6 |      1 | low      |
