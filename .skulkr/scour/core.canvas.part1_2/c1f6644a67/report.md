# core.canvas.part1_2: saturation

Repeated blind reviews of the area `core.canvas.part1_2` (19 files, 2592 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.84). The next defect should cost about $3.98. `skulkr scour report core.canvas.part1_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.78 |    $0.59 |     3.2 |
|   2 | claude |        4 |   4 |        7 |   7 |   0 |       17.5 |   10.5 |   100.0% | $0.61 |    $0.34 |     2.0 |
|   3 | claude |        3 |   3 |       10 |  10 |   0 |       40.0 |   30.0 |   100.0% | $0.81 |    $0.32 |     2.2 |
|   4 | claude |        2 |   1 |       11 |  10 |   1 |       48.5 |   37.5 |    78.1% | $0.92 |    $0.38 |     2.9 |
|   5 | claude |        6 |   3 |       14 |  10 |   4 |       24.0 |   10.0 |    46.3% | $1.17 |    $0.38 |     3.3 |
|   6 | claude |        2 |   0 |       14 |   9 |   4 |       22.4 |    8.4 |    38.2% | $1.03 |    $0.45 |     3.2 |
|   7 | claude |        2 |   1 |       15 |   9 |   5 |       21.9 |    6.9 |    34.5% | $1.06 |    $0.49 |     3.1 |
|   8 | claude |        1 |   1 |       16 |  10 |   5 |       24.8 |    8.8 |    38.0% | $0.89 |    $0.52 |     2.5 |
|   9 | claude |        3 |   1 |       17 |  11 |   3 |       34.9 |   17.9 |    39.6% | $0.80 |    $0.53 |     2.2 |
|  10 | claude |        1 |   0 |       17 |  10 |   4 |       28.3 |   11.3 |    34.0% | $0.70 |    $0.58 |     1.8 |
|  11 | claude |        3 |   0 |       17 |   8 |   6 |       21.8 |    4.8 |    23.2% | $1.19 |    $0.65 |     2.8 |
|  12 | claude |        2 |   1 |       18 |   8 |   7 |       22.2 |    4.2 |    21.6% | $1.31 |    $0.68 |     1.9 |
|  13 | claude |        1 |   0 |       18 |   8 |   7 |       22.2 |    4.2 |    21.2% | $1.19 |    $0.75 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude      | Chao2     |        35 |       20 |       25.2 |    5.2 |    16.7% |       – |
| all sources | Chao2     |        36 |       20 |       22.2 |    2.2 |    11.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                  | where                                                                             | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A refused unavailable backend blocks a different backend permanently on the same unopened canvas, via a backend-independent refusal set                                                 | packages/core/src/canvas/canvasRenderer.ts:222 (refuse / bind guard)              |     2 |      1 | medium   |
| D2  | Command rasterization yields negative source extents for a flipped view (negative y scale), which raster validation rejects                                                             | packages/core/src/canvas/commandRasterizer.ts:46                                  |     – |      0 | medium   |
| D3  | Content bounds include copies of a group's own box that the draw tree never draws, inflating zoom-to-fit and minimap framing                                                            | packages/core/src/canvas/contentBounds.ts:32                                      |     3 |      2 | medium   |
| D4  | sceneContentBounds still counts a consuming container's operands when the container sits on a hidden layer and draws copies, so hidden content inflates the bounds                      | packages/core/src/canvas/contentBounds.ts:41 (sceneContentBounds)                 |     4 |      2 | low      |
| D5  | commandRasterizer assumes the page view is axis-aligned, so a rotated or skewed view rasterizes wrong                                                                                   | packages/core/src/canvas/commandRasterizer.ts:47 (commandRasterizer)              |     1 |      4 | low      |
| D6  | A LOD rung the painter does not paint falls back to the full paint but drops the label overlay                                                                                          | packages/core/src/canvas/defaultDrawOne.ts:52 (defaultDrawOne)                    |     – |      0 | –        |
| D7  | A container's clip is built from its undrawn world pose while its paint uses drawnPose, so the clip and the drawn content disagree                                                      | packages/core/src/canvas/buildSceneTree.ts:253 (visit, ownClipOf(..., pose, ...)) |     3 |      1 | low      |
| D8  | A select-tool range never reaches nodes on a parallax layer                                                                                                                             | packages/core/src/canvas/centersBetween.ts:27 (centersAmong)                      |     1 |      2 | medium   |
| D9  | A lost WebGPU device can be rebuilt on before its loss handler clears the cached device                                                                                                 | packages/core/src/canvas/canvasRenderer.ts:268 (leaseCanvasRenderer bind)         |     1 |      1 | low      |
| D10 | sceneContentBounds counts the copies drawn by a copying container whose ancestor is hidden, so hidden content inflates the bounds                                                       | packages/core/src/canvas/contentBounds.ts:35 (sceneContentBounds)                 |     2 |      2 | medium   |
| D11 | In a composing scene the painter gets the override path in the local frame while the pose it gets is the world pose, so the path is drawn in the wrong place                            | packages/core/src/canvas/derivedPath.ts:62 (sceneOverridePathOf)                  |     2 |      4 | medium   |
| D12 | A rejected WebGPU device request is cached as "none" for the rest of the page's life, so it is never retried                                                                            | packages/core/src/canvas/canvasBackend.ts:50 (rendererDevice)                     |     2 |      2 | low      |
| D13 | drawnBoundsOf leaves out a derived node's children, which the non-derived branch includes                                                                                               | packages/core/src/canvas/drawnBounds.ts:174 (derivedBoundsOf)                     |     3 |      3 | medium   |
| D14 | drawnBoundsOf boxes a derived path without turning it by the node's own frame, though painting turns it, so the bounds miss the drawn ink                                               | packages/core/src/canvas/drawnBounds.ts:129 (derivedBoundsOf)                     |     5 |      2 | low      |
| D15 | A copy's transform is applied in the child's parallax plane instead of being carried from the container's plane as its clips are, so copies on a parallax layer land in the wrong place | packages/core/src/canvas/buildSceneTree.ts:57 (wrapInChain)                       |     5 |      1 | low      |
| D16 | defaultPaintBounds ignores the LOD rung, so a rung that paints outside the full painter's box gets culled                                                                               | packages/core/src/canvas/defaultDrawOne.ts:115 (defaultPaintBounds)               |     5 |      1 | low      |
| D17 | A select-tool range puts a group and its own members together, so both the group and its children are selected                                                                          | packages/core/src/canvas/centersBetween.ts:31 (centersAmong)                      |     7 |      1 | low      |
| D18 | A container that draws copies loses every copy when LOD picks a rung that skips children                                                                                                | packages/core/src/canvas/buildSceneTree.ts:241 (visit)                            |     8 |      1 | medium   |
| D19 | The LOD rung is chosen from the node's world pose, but its cull and painter use the drawn pose, so the rung can be wrong for what is actually drawn                                     | packages/core/src/canvas/buildSceneTree.ts:221 (buildSceneTree visit)             |     9 |      2 | low      |
| D20 | A level-of-detail rung that skips children drops visible descendants when the container itself is not painted (hidden layer, or another layer under forLayer)                           | packages/core/src/canvas/buildSceneTree.ts:228 (visit)                            |    12 |      1 | medium   |
