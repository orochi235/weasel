# core.canvas.SceneCanvas.part2_2: saturation

Repeated blind reviews of the area `core.canvas.SceneCanvas.part2_2` (21 files, 2164 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Not stopped yet. The next defect should cost about $2.01. `skulkr scour report core.canvas.SceneCanvas.part2_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.80 |    $0.60 |     3.3 |
|   2 | claude |        2 |   2 |        5 |   5 |   0 |       10.0 |    5.0 |   100.0% | $1.26 |    $0.61 |     2.7 |
|   3 | claude |        1 |   0 |        5 |   4 |   1 |        7.0 |    2.0 |    53.3% | $1.16 |    $0.84 |     2.8 |
|   4 | claude |        2 |   2 |        7 |   6 |   1 |       12.6 |    5.6 |    67.5% | $1.11 |    $0.76 |     2.4 |
|   5 | claude |        2 |   1 |        8 |   6 |   2 |       15.2 |    7.2 |    51.4% | $1.10 |    $0.80 |     2.8 |
|   6 | claude |        2 |   1 |        9 |   6 |   3 |       14.0 |    5.0 |    41.7% | $1.28 |    $0.86 |     3.6 |
|   7 | claude |        2 |   0 |        9 |   5 |   3 |       12.6 |    3.6 |    29.8% | $0.61 |    $0.93 |     1.4 |
|   8 | claude |        1 |   0 |        9 |   5 |   2 |       14.5 |    5.5 |    29.9% | $1.39 |    $1.08 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        0 |          – |      – |        – |       – |
| claude      | Chao2     |        29 |        9 |       15.0 |    6.0 |    32.4% |       – |
| all sources | Chao2     |        30 |        9 |       15.0 |    6.0 |    32.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                 | where                                                                                                  | first | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | `setPathEdit(null)` leaves a gated path's edit stored, so it reopens later                                                                             | packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts:43 (setPathEdit)                        |     1 |      1 | medium   |
| D2  | `setPathEdit` switching paths keeps the previous path's selected mark and marquee                                                                      | packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts:42-46 (setPathEdit)                     |     1 |      1 | low      |
| D3  | A view id with no view registry is treated as a foreign view, losing pixel picking and LOD                                                             | packages/core/src/canvas/SceneCanvas/useScenePickers.ts:363 (askedOwnView)                             |     1 |      3 | low      |
| D4  | When the path-editing overlay slot is off, the snap readout and slops halos render beneath the selection chrome                                        | packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts:157 (useSceneCanvasLayers, overlayAnchor) |     2 |      1 | low      |
| D5  | With routing={[]}, doubleClickNames is rebuilt on every render, which churns the surface view inputs                                                   | packages/core/src/canvas/SceneCanvas/useScenePicking.ts:113 (useScenePicking, doubleClickNames memo)   |     2 |      2 | low      |
| D6  | A geometry.boundsOf override skips the plane mapping, so chrome on a parallax-layer node boxes the wrong place                                         | packages/core/src/canvas/SceneCanvas/useScenePickers.ts:250 (wiredBoundsOf)                            |     4 |      2 | medium   |
| D7  | The pixel-pick path re-gates hits with a bare pick source, so the canvas's alphaFor is not applied to pixel hits                                       | packages/core/src/canvas/SceneCanvas/useScenePickers.ts:347 (reachableHits)                            |     4 |      1 | low      |
| D8  | An inline `<SceneCanvas tiles>` literal rebuilds every scene layer on every render                                                                     | packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts:45 (useSceneSlotLayers)                     |     5 |      3 | medium   |
| D9  | Hover builds a declared view's pick view on its own instead of using declaredPickView, the way press picks do, so hover and press can pick differently | packages/core/src/canvas/SceneCanvas/useSceneChrome.ts:43 (useSceneHover)                              |     6 |      1 | low      |
