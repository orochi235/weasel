# core.canvas.SceneCanvas.props: saturation

Repeated blind reviews of the area `core.canvas.SceneCanvas.props` (11 files, 1103 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D14 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.39. `skulkr ledger report core.canvas.SceneCanvas.props` rewrites this file from the ledger.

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
|  14 | codex  |        2 |   2 |        8 |   6 |   1 |       15.0 |    7.0 |    39.0% | $0.17 |    $1.28 |     0.2 |
|  15 | codex  |        5 |   4 |       12 |   9 |   2 |       30.9 |   18.9 |    43.6% | $0.51 |    $0.89 |     2.3 |
|  16 | codex  |        5 |   0 |       12 |   5 |   5 |       14.3 |    2.3 |    17.6% | $0.51 |    $0.94 |     2.6 |
|  17 | codex  |        7 |   3 |       15 |   8 |   2 |       30.1 |   15.1 |    24.2% | $0.52 |    $0.78 |     2.5 |
|  18 | codex  |        5 |   0 |       15 |   8 |   1 |       28.2 |   13.2 |    21.3% | $0.41 |    $0.81 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |        9 |       13.8 |    4.8 |    14.3% |       – |
| all sources    | Chao2     |        40 |       21 |       18.0 |   44.0 |    67.7% |       – |
| claude × codex | Chapman   |         – |       15 |       65.0 |   50.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                       | where                                                                                                       | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Reported gesture bounds and the painted insert preview use different rules for when a pencil insert counts                                                   | packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:54 (dispatcherInsertBounds)                 |     2 |      7 |     0 | low      |
| D2  | A refinement contradicted through `includes` is silently violated instead of throwing                                                                        | packages/core/src/canvas/SceneCanvas/features.ts:233 (resolveFeatures, `place`)                             |     4 |      1 |     0 | low      |
| D3  | pickTolerancePx's doc says "Default 4", but the targets.pickTolerancePx kit setting takes precedence over that default                                       | packages/core/src/canvas/SceneCanvas/geometryProps.ts:42 (SceneCanvasGeometry.pickTolerancePx)              |     5 |      1 |     0 | low      |
| D4  | A preset that both includes and refines another preset is placed after it in the order, so its refinement does not take effect                               | packages/core/src/canvas/SceneCanvas/features.ts:255 (resolveFeatures, `place`)                             |     5 |      2 |     0 | low      |
| D5  | Insert-preview outline is mapped to screen as sx·X + pan, losing floating-point precision far from the origin                                                | packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts:33 (insertPreviewCommands)                    |     6 |      1 |     0 | low      |
| D6  | A gesture source keeps notifying from the original dispatcher after its getter changes, so subscribers miss the new dispatcher's changes                     | packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:85 (createGestureSource)                    |    13 |      0 |     1 | low      |
| D7  | Insert preview loses precision far from the origin                                                                                                           | packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts:32 (insertPreviewCommands, toScreen)          |     – |      0 |     0 | –        |
| D8  | An image insert preview is drawn upright under a flipped view while the outlines beside it are flipped                                                       | packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts:68 (insertPreviewCommands)                    |     – |      0 |     0 | –        |
| D9  | A partial selectionOverlay.handles override drops the device-scaled default handle size                                                                      | packages/core/src/canvas/SceneCanvas/mergeLayers.ts:63 (mergeLayersWithDefaults)                            |     – |      0 |     0 | –        |
| D10 | Gesture bounds of an in-flight insert omit its copies, which the preview paints                                                                              | packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:47 (dispatcherInsertBounds)                 |     – |      0 |     0 | –        |
| D11 | The features.ts module doc lists editing's presets as if core ships them                                                                                     | packages/core/src/canvas/SceneCanvas/features.ts:10 (module doc)                                            |     – |      0 |     0 | –        |
| D12 | The image insert preview is not drawn for the insert's copies, while the outlines are                                                                        | packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts:68 (insertPreviewCommands)                    |     – |      0 |     0 | –        |
| D13 | Mixed include/refine preset cycles are accepted, so the resolver silently reverses a declared refinement instead of rejecting it                             | packages/core/src/canvas/SceneCanvas/features.ts:257 (resolveFeatures, `place`)                             |    14 |      0 |     1 | medium   |
| D14 | Gesture bounds of a rotated insert copy are computed from the transformed corners of the source's axis-aligned box, so they overstate what the preview draws | packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:56 (dispatcherInsertBounds)                 |    14 |      0 |     5 | medium   |
| D15 | Duplicate tool definitions in one preset silently replace each other                                                                                         | packages/core/src/canvas/SceneCanvas/features.ts:329 (presetOwnToolPools)                                   |    15 |      0 |     4 | medium   |
| D16 | Presets sharing a build lose tool ownership during conflict resolution                                                                                       | packages/core/src/canvas/SceneCanvas/features.ts:255 (resolveFeatures)                                      |    15 |      0 |     3 | medium   |
| D17 | Pose picking tests path geometry instead of the documented pose rectangle                                                                                    | packages/core/src/canvas/SceneCanvas/geometryProps.ts:25 (SceneCanvasGeometry.picking)                      |    15 |      0 |     4 | medium   |
| D18 | Path edit accepts an anchor selection callback it silently ignores                                                                                           | packages/core/src/canvas/SceneCanvas/pathEditHost.ts:19 (PathEditHost)                                      |    15 |      0 |     4 | low      |
| D19 | Disabling rotation can break a preset's ambient method                                                                                                       | packages/core/src/canvas/SceneCanvas/features.ts:293 (withoutSelectRotate)                                  |    17 |      0 |     1 | medium   |
| D20 | Installing a dispatcher after the getter returned undefined can reuse the empty version, so the change can go unseen                                         | packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:94 (createGestureSource)                    |    17 |      0 |     1 | low      |
| D21 | Click observers (onClick, onDoubleClick) can report a node from the wrong view                                                                               | packages/core/src/canvas/SceneCanvas/pointerProps.ts:31 (SceneCanvasPointerProps.onDoubleClick and onClick) |    17 |      0 |     1 | medium   |
