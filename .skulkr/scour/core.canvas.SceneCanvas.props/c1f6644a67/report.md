# core.canvas.SceneCanvas.props: saturation

Repeated blind reviews of the area `core.canvas.SceneCanvas.props` (11 files, 1103 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $2.69. `skulkr scour report core.canvas.SceneCanvas.props` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $1.36 |        – |     2.5 |
|   2 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.61 |    $1.97 |     2.2 |
|   3 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.39 |    $2.36 |     1.5 |
|   4 | claude |        2 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    20.0% | $0.74 |    $1.55 |     1.9 |
|   5 | claude |        2 |   2 |        4 |   3 |   1 |        5.2 |    1.2 |    51.4% | $0.98 |    $1.02 |     2.4 |
|   6 | claude |        2 |   1 |        5 |   4 |   0 |       10.0 |    5.0 |    50.4% | $0.82 |    $0.98 |     2.3 |
|   7 | claude |        1 |   0 |        5 |   4 |   0 |       10.1 |    5.1 |    45.0% | $0.91 |    $1.16 |     2.2 |
|   8 | claude |        1 |   0 |        5 |   4 |   0 |       10.3 |    5.3 |    40.6% | $0.70 |    $1.30 |     1.8 |
|   9 | claude |        1 |   0 |        5 |   4 |   0 |       10.3 |    5.3 |    36.9% | $0.69 |    $1.44 |     1.8 |
|  10 | claude |        1 |   0 |        5 |   4 |   0 |       10.4 |    5.4 |    33.9% | $0.70 |    $1.58 |     1.8 |
|  11 | claude |        0 |   0 |        5 |   4 |   0 |       10.5 |    5.5 |    34.1% | $0.55 |    $1.69 |     2.0 |
|  12 | claude |        1 |   0 |        5 |   3 |   1 |        6.4 |    1.4 |    23.6% | $1.38 |    $1.96 |     2.4 |
|  13 | codex  |        1 |   1 |        6 |   4 |   1 |        8.8 |    2.8 |    29.5% | $0.22 |    $1.67 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         1 |        1 |          – |      – |        – |       – |
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources    | Chao2     |        35 |       12 |       13.0 |    7.9 |    20.7% |       – |
| claude × codex | Chapman   |         – |        6 |       11.0 |    5.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                              | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Reported gesture bounds and the painted insert preview use different rules for when a pencil insert counts                               | packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:54 (dispatcherInsertBounds)        |     2 |      7 |     0 | low      |
| D2  | A refinement contradicted through `includes` is silently violated instead of throwing                                                    | packages/core/src/canvas/SceneCanvas/features.ts:233 (resolveFeatures, `place`)                    |     4 |      1 |     0 | low      |
| D3  | pickTolerancePx's doc says "Default 4", but the targets.pickTolerancePx kit setting takes precedence over that default                   | packages/core/src/canvas/SceneCanvas/geometryProps.ts:42 (SceneCanvasGeometry.pickTolerancePx)     |     5 |      1 |     0 | low      |
| D4  | A preset that both includes and refines another preset is placed after it in the order, so its refinement does not take effect           | packages/core/src/canvas/SceneCanvas/features.ts:255 (resolveFeatures, `place`)                    |     5 |      2 |     0 | low      |
| D5  | Insert-preview outline is mapped to screen as sx·X + pan, losing floating-point precision far from the origin                            | packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts:33 (insertPreviewCommands)           |     6 |      1 |     0 | low      |
| D6  | A gesture source keeps notifying from the original dispatcher after its getter changes, so subscribers miss the new dispatcher's changes | packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:85 (createGestureSource)           |    13 |      0 |     1 | low      |
| D7  | Insert preview loses precision far from the origin                                                                                       | packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts:32 (insertPreviewCommands, toScreen) |     – |      0 |     0 | –        |
| D8  | An image insert preview is drawn upright under a flipped view while the outlines beside it are flipped                                   | packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts:68 (insertPreviewCommands)           |     – |      0 |     0 | –        |
| D9  | A partial selectionOverlay.handles override drops the device-scaled default handle size                                                  | packages/core/src/canvas/SceneCanvas/mergeLayers.ts:63 (mergeLayersWithDefaults)                   |     – |      0 |     0 | –        |
| D10 | Gesture bounds of an in-flight insert omit its copies, which the preview paints                                                          | packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:47 (dispatcherInsertBounds)        |     – |      0 |     0 | –        |
| D11 | The features.ts module doc lists editing's presets as if core ships them                                                                 | packages/core/src/canvas/SceneCanvas/features.ts:10 (module doc)                                   |     – |      0 |     0 | –        |
| D12 | The image insert preview is not drawn for the insert's copies, while the outlines are                                                    | packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts:68 (insertPreviewCommands)           |     – |      0 |     0 | –        |
