# core.canvas.part1_2: saturation

Repeated blind reviews of the area `core.canvas.part1_2` (21 files, 2703 lines) at the frozen commit
`fb21e432a3`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr ledger report core.canvas.part1_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.99 |    $0.33 |     1.6 |
|   2 | claude |        3 |   0 |        3 |   0 |   3 |        3.0 |    0.0 |     0.0% | $0.67 |    $0.55 |     1.8 |
|   3 | claude |        2 |   0 |        3 |   0 |   1 |        3.0 |    0.0 |     0.0% | $0.73 |    $0.80 |     1.9 |
|   4 | claude |        4 |   1 |        4 |   1 |   0 |        4.0 |    0.0 |     0.0% | $0.62 |    $0.75 |     1.9 |
|   5 | claude |        3 |   0 |        4 |   0 |   1 |        4.0 |    0.0 |     0.0% | $0.59 |    $0.90 |     1.9 |
|   6 | codex  |        1 |   1 |        5 |   1 |   1 |        5.0 |    0.0 |     4.5% | $0.22 |    $0.76 |     0.1 |
|   7 | codex  |        1 |   0 |        5 |   0 |   2 |        5.0 |    0.0 |     0.0% | $0.22 |    $0.81 |     0.1 |
|   8 | codex  |        4 |   3 |        8 |   3 |   2 |       10.0 |    2.0 |    12.0% | $0.18 |    $0.53 |     0.6 |
|   9 | codex  |        9 |   7 |       15 |   8 |   4 |       22.1 |    7.1 |    23.7% | $0.59 |    $0.32 |     3.0 |
|  10 | codex  |       13 |   8 |       23 |  13 |   5 |       38.2 |   15.2 |    27.9% | $0.74 |    $0.24 |     4.7 |
|  11 | codex  |       11 |   1 |       24 |   8 |   9 |       27.2 |    3.2 |    12.1% | $0.82 |    $0.27 |     4.7 |
|  12 | codex  |       10 |   2 |       26 |   8 |   9 |       29.3 |    3.3 |    10.4% | $0.60 |    $0.27 |     3.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       22 |       26.6 |    4.6 |    13.8% |       – |
| all sources    | Chao2     |        12 |       26 |       12.0 |   33.0 |    55.9% |       – |
| claude × codex | Chapman   |         – |       26 |       59.0 |   33.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                               | where                                                                                     | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A canvas that painted with WebGPU is refused for good when its device is lost during a GPU restart                                                                                   | packages/core/src/canvas/canvasBackend.ts:96 (chooseBackend)                              |     1 |      5 |     0 | medium   |
| D2  | drawnBoundsScene boxes a nested node's pose-override path in its local frame in a composing scene                                                                                    | packages/core/src/canvas/derivedPath.ts:317 (drawnScenes, derivedPathOf)                  |     1 |      5 |     1 | medium   |
| D3  | buildSceneTree computes a container's copies from its world pose, not the pose it is drawn at                                                                                        | packages/core/src/canvas/buildSceneTree.ts:228 (visitBelow / visit, copiesOf(node, pose)) |     1 |      3 |     0 | low      |
| D4  | Zoom-to-fit counts the copies of a copying container that sits inside a hidden subtree                                                                                               | packages/core/src/canvas/contentBounds.ts:36 (sceneContentBounds)                         |     4 |      2 |     0 | medium   |
| D5  | Eyedropper samples one device column past the last backing pixel when the scaled CSS width rounds down                                                                               | packages/core/src/canvas/layerSample.ts:55 (planLayerSample)                              |     6 |      0 |     2 | low      |
| D6  | A fitted insert extent reports lands' full size on an axis where its geometry has no extent                                                                                          | packages/core/src/canvas/insertPreviewExtent.ts:64 (fitted)                               |     – |      0 |     0 | –        |
| D7  | The layer sampler never receives the canvas's imageMinification, so its raster session always uses 'mipmap' and a downscaled image can sample a different color from the one painted | packages/core/src/canvas/layerSample.ts:90 (createLayerSampler)                           |     8 |      0 |     1 | medium   |
| D8  | derivedBoundsOf measures a derived path's screen-pixel stroke with an untransformed zero rectangle, so selection bounds are wrong for a rotated derived path under anisotropic zoom  | packages/core/src/canvas/drawnBounds.ts:130 (derivedBoundsOf)                             |     8 |      0 |     5 | medium   |
| D9  | Range selection uses a computed path's box without its pose transform, so a range ending at a rotated computed path includes or omits nearby objects incorrectly                     | packages/core/src/canvas/centersBetween.ts:48 (boxQuery)                                  |     8 |      0 |     5 | medium   |
| D10 | A stand-in's over-children paint lands below the children its rung keeps in a copy                                                                                                   | packages/core/src/canvas/buildSceneTree.ts:364 (visit)                                    |     9 |      0 |     1 | medium   |
| D11 | A failed shared-tile bind can block later whole-surface WebGPU rendering                                                                                                             | packages/core/src/canvas/canvasRenderer.ts:150 (createWebGL)                              |     9 |      0 |     2 | medium   |
| D12 | Moving a renderer lease can leave its old context-restoration listener attached                                                                                                      | packages/core/src/canvas/canvasRenderer.ts:267 (bind)                                     |     9 |      0 |     3 | low      |
| D13 | Content bounds size outline clips at the camera zoom instead of their layer's zoom                                                                                                   | packages/core/src/canvas/contentLevels.ts:96 (ContentLevels.clipBoxOf)                    |     9 |      0 |     4 | medium   |
| D14 | Output-grid snapping moves the pose but leaves an override path at its old position                                                                                                  | packages/core/src/canvas/derivedPath.ts:64 (sceneOverridePathAt)                          |     9 |      0 |     2 | medium   |
| D15 | A computed outline clip inherits a container turn that its own paint removes                                                                                                         | packages/core/src/canvas/buildSceneTree.ts:301 (visitBelow)                               |     9 |      0 |     4 | medium   |
| D16 | A reversing level-of-detail fade can make a fading label intercept a click                                                                                                           | packages/core/src/canvas/buildSceneTree.ts:370 (visit)                                    |     9 |      0 |     1 | medium   |
| D17 | Releasing a lease leaves its pending device notification active                                                                                                                      | packages/core/src/canvas/canvasRenderer.ts:349 (leaseCanvasRenderer.release)              |    10 |      0 |     2 | low      |
| D18 | A fully clipped node can still anchor a range selection                                                                                                                              | packages/core/src/canvas/centersBetween.ts:32 (centersAmong)                              |    10 |      0 |     2 | medium   |
| D19 | Opposite parent and child rotations cancel a derived path's own turn                                                                                                                 | packages/core/src/canvas/derivedPath.ts:317 (withoutInheritedFrame)                       |    10 |      0 |     1 | medium   |
| D20 | A whole-canvas WebGPU refusal also blocks WebGL tile rendering                                                                                                                       | packages/core/src/canvas/canvasRenderer.ts:269 (leaseCanvasRenderer.bind)                 |    10 |      0 |     2 | medium   |
| D21 | Outline clips ignore a presentation override of the container's shape                                                                                                                | packages/core/src/canvas/buildSceneTree.ts:301 (buildSceneTree.visitBelow)                |    10 |      0 |     2 | medium   |
| D22 | A mark's children can cover its default label                                                                                                                                        | packages/core/src/canvas/defaultDrawOne.ts:86 (defaultDrawOne)                            |    10 |      0 |     2 | low      |
| D23 | Fit and selection export can crop a default label outside its pose box                                                                                                               | packages/core/src/canvas/drawnBounds.ts:100 (inkExtentsOf)                                |    10 |      0 |     1 | medium   |
| D24 | Range selection misses marks visible only through an ancestor's copy                                                                                                                 | packages/core/src/canvas/centersBetween.ts:54 (boxQuery)                                  |    10 |      0 |     3 | medium   |
| D25 | Shift-selection tests screen-sized text clips at unit zoom instead of the current view zoom                                                                                          | packages/core/src/canvas/centersBetween.ts:54 (boxQuery)                                  |    11 |      0 |     1 | low      |
| D26 | Over-children paint can replace a range endpoint's bounds even when that paint is clipped away                                                                                       | packages/core/src/canvas/centersBetween.ts:59 (boxQuery)                                  |    12 |      0 |     1 | medium   |
| D27 | Range selection admits shapes whose bounding box overlaps an ancestor clip though the shape itself does not                                                                          | packages/core/src/canvas/centersBetween.ts:63 (boxQuery.clipAdmits)                       |    12 |      0 |     1 | medium   |
| D28 | The drawn-scene differential comparison drops copy membership, so differences in it go undetected                                                                                    | packages/core/src/canvas/drawnItems.fixture.ts:199 (lineOf)                               |     – |      0 |     0 | low      |
