# labkit.scene: saturation

Repeated blind reviews of the area `labkit.scene` (11 files, 552 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: the next defect would cost about $2.39, over the limit of $2.18 (4× the $0.55 going rate). The next defect should cost about $2.39. `skulkr scour report labkit.scene` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.2 |
|   2 | claude |        4 |   4 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.76 |    $0.38 |     3.5 |
|   3 | claude |        3 |   2 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $1.57 |    $0.50 |     3.5 |
|   4 | claude |        5 |   3 |       10 |   7 |   3 |       16.1 |    6.1 |    41.9% | $1.50 |    $0.50 |     3.6 |
|   5 | claude |        3 |   0 |       10 |   6 |   2 |       17.2 |    7.2 |    32.1% | $1.46 |    $0.64 |     3.6 |
|   6 | claude |        3 |   0 |       10 |   5 |   2 |       15.2 |    5.2 |    22.7% | $1.90 |    $0.83 |     4.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude         | Chao2     |         5 |       10 |       13.3 |    3.3 |    21.4% |       – |
| all sources    | Chao2     |         6 |       10 |       15.2 |    5.2 |    22.7% |       – |
| codex × claude | Chapman   |         – |       10 |       10.0 |    0.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                                           | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Reset does not reopen the original path edit when state.scene was already null, since the reset notification only fires on a stored-scene change to null | packages/labkit/src/scene/useTrialScene.ts:66 (useTrialScene)                                   |     1 |     1 |      2 | medium   |
| D2  | A scene trial's saved undo history keeps guide and layer-list steps, so restoring it after a reload throws                                               | packages/labkit/src/scene/sceneTrialHistory.ts:78 (sceneTrialHistory, serialize / restore)      |     2 |     0 |      4 | high     |
| D3  | A reset, or another tab's write, that lands while a journal is open throws out of useTrialScene's stored effect                                          | packages/labkit/src/scene/useTrialScene.ts:63 (useTrialScene, the stored effect)                |     2 |     0 |      2 | low      |
| D4  | A slot tool the canvas registers later is never pushed to the slot, so the slot and the canvas fall out of step                                          | packages/labkit/src/scene/useSceneToolSlot.ts:55 (useSceneToolSlot, reported)                   |     2 |     0 |      1 | low      |
| D5  | A canvas that opens with no active tool never updates the slot on its first tool pick                                                                    | packages/labkit/src/scene/useSceneToolSlot.ts:55 (useSceneToolSlot, reported)                   |     2 |     0 |      2 | low      |
| D6  | The lab's zoom controls ignore the canvas's own zoom limits and zoom axis                                                                                | packages/labkit/src/scene/useSceneCamera.ts:28 (useSceneCamera camera.set / zoomRange / zoomOf) |     3 |     0 |      1 | medium   |
| D7  | The trial's tool rail keeps a scene canvas's live keys after the canvas unmounts                                                                         | packages/labkit/src/scene/useSceneToolSlot.ts:43 (useSceneToolSlot reported)                    |     3 |     0 |      3 | low      |
| D8  | Guide edits on a TrialSceneCanvas cut the saved scene undo history down to the steps after the last guide edit                                           | packages/labkit/src/scene/useSceneRulers.tsx:34 (useSceneRulers)                                |     4 |     0 |      1 | medium   |
| D9  | Restoring a saved scene history that names an op the scene no longer registers throws out of the trial's restore effect                                  | packages/labkit/src/scene/sceneTrialHistory.ts:86 (sceneTrialHistory restore)                   |     4 |     0 |      1 | low      |
| D10 | Two slot changes before the canvas re-reports its tool can leave the canvas on the first, stale tool                                                     | packages/labkit/src/scene/useSceneToolSlot.ts:76 (pushTool)                                     |     4 |     0 |      1 | low      |
