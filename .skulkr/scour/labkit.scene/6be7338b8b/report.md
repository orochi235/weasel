# labkit.scene: saturation

Repeated blind reviews of the area `labkit.scene` (11 files, 552 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.22. `skulkr scour report labkit.scene` rewrites this file from the ledger.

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
|   7 | codex  |        1 |   1 |       11 |   6 |   2 |       18.7 |    7.7 |    27.0% | $0.17 |    $0.77 |     0.2 |
|   8 | codex  |        6 |   5 |       16 |  10 |   3 |       30.6 |   14.6 |    35.4% | $0.46 |    $0.56 |     2.2 |
|   9 | codex  |        5 |   3 |       19 |  11 |   5 |       29.8 |   10.8 |    31.9% | $0.41 |    $0.49 |     2.0 |
|  10 | codex  |        8 |   3 |       22 |  11 |   6 |       31.1 |    9.1 |    25.2% | $0.42 |    $0.45 |     2.7 |
|  11 | codex  |        4 |   1 |       23 |  10 |   8 |       28.7 |    5.7 |    20.0% | $0.34 |    $0.44 |     1.7 |
|  12 | codex  |        6 |   1 |       24 |   8 |  10 |       26.9 |    2.9 |    13.3% | $0.37 |    $0.44 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        12 |       24 |       12.0 |   63.0 |    72.4% |       – |
| codex × claude | Chapman   |         – |       24 |       87.0 |   63.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                         | where                                                                                           | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Reset does not reopen the original path edit when state.scene was already null, since the reset notification only fires on a stored-scene change to null                       | packages/labkit/src/scene/useTrialScene.ts:66 (useTrialScene)                                   |     1 |     1 |      2 | medium   |
| D2  | A scene trial's saved undo history keeps guide and layer-list steps, so restoring it after a reload throws                                                                     | packages/labkit/src/scene/sceneTrialHistory.ts:78 (sceneTrialHistory, serialize / restore)      |     2 |     0 |      4 | high     |
| D3  | A reset, or another tab's write, that lands while a journal is open throws out of useTrialScene's stored effect                                                                | packages/labkit/src/scene/useTrialScene.ts:63 (useTrialScene, the stored effect)                |     2 |     0 |      2 | low      |
| D4  | A slot tool the canvas registers later is never pushed to the slot, so the slot and the canvas fall out of step                                                                | packages/labkit/src/scene/useSceneToolSlot.ts:55 (useSceneToolSlot, reported)                   |     2 |     0 |      1 | low      |
| D5  | A canvas that opens with no active tool never updates the slot on its first tool pick                                                                                          | packages/labkit/src/scene/useSceneToolSlot.ts:55 (useSceneToolSlot, reported)                   |     2 |     0 |      2 | low      |
| D6  | The lab's zoom controls ignore the canvas's own zoom limits and zoom axis                                                                                                      | packages/labkit/src/scene/useSceneCamera.ts:28 (useSceneCamera camera.set / zoomRange / zoomOf) |     3 |     0 |      1 | medium   |
| D7  | The trial's tool rail keeps a scene canvas's live keys after the canvas unmounts                                                                                               | packages/labkit/src/scene/useSceneToolSlot.ts:43 (useSceneToolSlot reported)                    |     3 |     0 |      3 | low      |
| D8  | Guide edits on a TrialSceneCanvas cut the saved scene undo history down to the steps after the last guide edit                                                                 | packages/labkit/src/scene/useSceneRulers.tsx:34 (useSceneRulers)                                |     4 |     0 |      1 | medium   |
| D9  | Restoring a saved scene history that names an op the scene no longer registers throws out of the trial's restore effect                                                        | packages/labkit/src/scene/sceneTrialHistory.ts:86 (sceneTrialHistory restore)                   |     4 |     0 |      1 | low      |
| D10 | Two slot changes before the canvas re-reports its tool can leave the canvas on the first, stale tool                                                                           | packages/labkit/src/scene/useSceneToolSlot.ts:76 (pushTool)                                     |     4 |     0 |      1 | low      |
| D11 | The Lab's zoom controls still zoom a canvas configured with viewport.zoom: false, because useSceneCamera treats false the same as an omitted option when publishing the camera | packages/labkit/src/scene/useSceneCamera.ts:33 (useSceneCamera)                                 |     7 |     2 |      0 | medium   |
| D12 | Undo fails to restore a guide edited inside a trial batch                                                                                                                      | packages/labkit/src/scene/sceneTrialHistory.ts:62 (sceneTrialHistory)                           |     8 |     2 |      0 | medium   |
| D13 | Enabling trial guide snapping can prevent the canvas from starting a snap gesture                                                                                              | packages/labkit/src/scene/useSceneRulers.tsx:56 (useSceneRulers)                                |     8 |     2 |      0 | medium   |
| D14 | Lab zoom can change the axis the canvas asked to hold fixed                                                                                                                    | packages/labkit/src/scene/useSceneCamera.ts:73 (zoomedTo)                                       |     8 |     5 |      0 | medium   |
| D15 | A superseded tool request can permanently suppress canvas tool picks                                                                                                           | packages/labkit/src/scene/useSceneToolSlot.ts:61 (useSceneToolSlot)                             |     8 |     3 |      0 | medium   |
| D16 | TrialSceneCanvas drops the cleanup returned by a callback ref                                                                                                                  | packages/labkit/src/scene/TrialSceneCanvas.tsx:84 (TrialSceneCanvasInner)                       |     8 |     2 |      0 | medium   |
| D17 | A deferred scene load erases the matching undo history received from another tab                                                                                               | packages/labkit/src/scene/useTrialScene.ts:136 (load)                                           |     9 |     2 |      0 | medium   |
| D18 | Turning on trial rulers can overwrite a caller's canvas layer                                                                                                                  | packages/labkit/src/scene/useSceneRulers.tsx:55 (useSceneRulers)                                |     9 |     2 |      0 | low      |
| D19 | The scene canvas story offers undo without any way to make an edit                                                                                                             | packages/labkit/src/scene/TrialSceneCanvas.stories.tsx:27 (Body)                                |     9 |     1 |      0 | low      |
| D20 | Undo availability and undo ordering read different stacks while a journal is open                                                                                              | packages/labkit/src/scene/sceneTrialHistory.ts:54 (sceneTrialHistory)                           |    10 |     2 |      0 | medium   |
| D21 | Absolute zoom preserves an existing axis ratio despite requesting the same scale on both axes                                                                                  | packages/labkit/src/scene/useSceneCamera.ts:81 (zoomedTo)                                       |    10 |     1 |      0 | medium   |
| D22 | An incoming scene load throws when a scene journal is suspended                                                                                                                | packages/labkit/src/scene/useTrialScene.ts:102 (createSceneArrivals)                            |    10 |     3 |      0 | medium   |
| D23 | Removing a requested tool before the canvas reports it can leave the request pending forever, freezing canvas-to-palette synchronization                                       | packages/labkit/src/scene/useSceneToolSlot.ts:111 (caughtUp)                                    |    11 |     2 |      0 | medium   |
| D24 | Lab zoom loses its center on one axis of an anisotropic scene view                                                                                                             | packages/labkit/src/scene/useSceneCamera.ts:75 (zoomedTo)                                       |    12 |     1 |      0 | medium   |
