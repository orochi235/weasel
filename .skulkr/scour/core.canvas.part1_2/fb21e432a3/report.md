# core.canvas.part1_2: saturation

Repeated blind reviews of the area `core.canvas.part1_2` (20 files, 2703 lines) at the frozen commit
`fb21e432a3`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.46. `skulkr scour report core.canvas.part1_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         7 |        5 |        7.0 |    4.0 |    44.4% |       – |
| claude × codex | Chapman   |         – |        5 |        9.0 |    4.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                 | where                                                                                     | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A canvas that painted with WebGPU is refused for good when its device is lost during a GPU restart     | packages/core/src/canvas/canvasBackend.ts:96 (chooseBackend)                              |     1 |      5 |     0 | medium   |
| D2  | drawnBoundsScene boxes a nested node's pose-override path in its local frame in a composing scene      | packages/core/src/canvas/derivedPath.ts:317 (drawnScenes, derivedPathOf)                  |     1 |      5 |     0 | medium   |
| D3  | buildSceneTree computes a container's copies from its world pose, not the pose it is drawn at          | packages/core/src/canvas/buildSceneTree.ts:228 (visitBelow / visit, copiesOf(node, pose)) |     1 |      3 |     0 | low      |
| D4  | Zoom-to-fit counts the copies of a copying container that sits inside a hidden subtree                 | packages/core/src/canvas/contentBounds.ts:36 (sceneContentBounds)                         |     4 |      2 |     0 | medium   |
| D5  | Eyedropper samples one device column past the last backing pixel when the scaled CSS width rounds down | packages/core/src/canvas/layerSample.ts:55 (planLayerSample)                              |     6 |      0 |     2 | low      |
| D6  | A fitted insert extent reports lands' full size on an axis where its geometry has no extent            | packages/core/src/canvas/insertPreviewExtent.ts:64 (fitted)                               |     – |      0 |     0 | –        |
