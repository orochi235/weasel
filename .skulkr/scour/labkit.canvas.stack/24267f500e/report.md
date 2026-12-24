# labkit.canvas.stack: saturation

Repeated blind reviews of the area `labkit.canvas.stack` (11 files, 1246 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D25 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report labkit.canvas.stack` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       15 |  13 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.28 |    $0.02 |     2.2 |
|   3 | codex  |       14 |   6 |       20 |  12 |   7 |       26.9 |    6.9 |    26.1% | $0.41 |    $0.04 |     2.9 |
|   4 | codex  |       12 |   2 |       22 |   9 |   8 |       25.8 |    3.8 |    13.8% | $0.37 |    $0.05 |     2.5 |
|   5 | codex  |       11 |   2 |       24 |  11 |   4 |       36.1 |   12.1 |    17.9% | $0.33 |    $0.06 |     2.2 |
|   6 | codex  |        5 |   5 |       29 |  16 |   4 |       55.7 |   26.7 |    25.5% | $0.33 |    $0.06 |     1.1 |
|   7 | codex  |        5 |   1 |       30 |  13 |   8 |       39.1 |    9.1 |    17.4% | $0.32 |    $0.07 |     1.0 |
|   8 | codex  |        9 |   4 |       34 |  15 |   7 |       48.1 |   14.1 |    18.6% | $0.39 |    $0.07 |     1.4 |
|   9 | codex  |        6 |   2 |       36 |  17 |   5 |       61.7 |   25.7 |    20.6% | $0.36 |    $0.08 |     1.2 |
|  10 | codex  |        7 |   0 |       36 |  15 |   6 |       52.9 |   16.9 |    16.4% | $0.33 |    $0.09 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       15.2 |    3.2 |    10.0% |       – |
| all sources | Chao2     |        11 |       36 |       10.0 |   17.0 |    16.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                    | where                                                                                                   | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Orbit consumes the double-click home gesture even when no home camera is configured, potentially displacing another double-click binding. | packages/labkit/src/canvas/Orbit.tsx (OrbitDispatch); packages/kernel3d/src/tools.ts (cameraHomeAction) |     1 |     5 | medium   |
| D2  | HostActions can overwrite the camera's dispatcher dependencies.                                                                           | packages/labkit/src/canvas/HostActions.tsx:47 (HostDispatch)                                            |     2 |     1 | medium   |
| D3  | HostActions treats two missing elements as a shared camera host.                                                                          | packages/labkit/src/canvas/HostActions.tsx:72 (useOnCameraElement)                                      |     2 |     1 | low      |
| D4  | The wheel slot keeps forwarding to an inactive camera.                                                                                    | packages/labkit/src/canvas/CameraWheelContext.ts:29 (useCameraWheelSlot)                                |     2 |     2 | medium   |
| D5  | Vertical-only scaling changes the stage measurements used by CanvasStack.                                                                 | packages/labkit/src/canvas/CanvasStack.tsx:99 (useMeasuredBox)                                          |     2 |     3 | medium   |
| D6  | A transform-only magnification leaves the canvas backing store undersampled.                                                              | packages/labkit/src/canvas/CanvasStack.tsx:114 (useMeasuredBox)                                         |     2 |     3 | medium   |
| D7  | CanvasStack never reports a resize to zero by zero.                                                                                       | packages/labkit/src/canvas/CanvasStack.tsx:204 (CanvasStack)                                            |     2 |     1 | low      |
| D8  | Nested 2D cameras route viewport actions to the wrong view.                                                                               | packages/labkit/src/canvas/CameraInput.tsx:219 (CameraDispatch)                                         |     2 |     2 | medium   |
| D9  | A 2D camera captures pointer presses with every pointer gesture disabled.                                                                 | packages/labkit/src/canvas/CameraInput.tsx:296 (CameraDispatch)                                         |     2 |     4 | medium   |
| D10 | Separate 2D cameras publish indistinguishable pointer origins.                                                                            | packages/labkit/src/canvas/CameraInput.tsx:305 (CameraDispatch)                                         |     2 |     4 | medium   |
| D11 | LinkedCursor projects through the previous camera on a controlled view change.                                                            | packages/labkit/src/canvas/LinkedCursor.tsx:21 (LinkedCursor)                                           |     2 |     4 | medium   |
| D12 | Orbit removes a caller-owned touch attribute on teardown.                                                                                 | packages/labkit/src/canvas/Orbit.tsx:111 (Orbit)                                                        |     2 |     4 | low      |
| D13 | HostActions calls onRegistry before its actions are registered.                                                                           | packages/labkit/src/canvas/HostActions.tsx:40 (HostDispatch)                                            |     2 |     2 | low      |
| D14 | CanvasStack watches the importing window's DPR instead of its host window's.                                                              | packages/labkit/src/canvas/CanvasStack.tsx:111 (useMeasuredBox)                                         |     2 |     3 | medium   |
| D15 | HostActions stays attached to the old element when a stable ref is retargeted.                                                            | packages/labkit/src/canvas/HostActions.tsx:72 (useOnCameraElement)                                      |     3 |     3 | medium   |
| D16 | Orbit dollies around the wrong point inside a scaled viewport.                                                                            | packages/labkit/src/canvas/Orbit.tsx:259 (OrbitDispatch)                                                |     3 |     2 | medium   |
| D17 | A standalone HostActions can run its parent camera's wheel action.                                                                        | packages/labkit/src/canvas/HostActions.tsx:47 (HostDispatch)                                            |     3 |     1 | medium   |
| D18 | Joining a camera with HostActions can hide the live dispatcher's diagnostics.                                                             | packages/labkit/src/canvas/HostActions.tsx:47 (HostDispatch)                                            |     3 |     1 | medium   |
| D19 | CanvasStack treats a CSS border as extra backing density.                                                                                 | packages/labkit/src/canvas/CanvasStack.tsx:99 (useMeasuredBox)                                          |     3 |     1 | medium   |
| D20 | CanvasStack story layers ignore the world frame passed through their args.                                                                | packages/labkit/src/canvas/CanvasStack.stories.tsx:24 (makeColoredLayer)                                |     3 |     1 | low      |
| D21 | A trial can lose annotation wheel forwarding while a camera remains mounted.                                                              | packages/labkit/src/canvas/CameraWheelContext.ts:36 (useCameraWheelSlot)                                |     4 |     1 | low      |
| D22 | Orbit misses viewport size changes caused by CSS transforms.                                                                              | packages/labkit/src/canvas/Orbit.tsx:127 (Orbit)                                                        |     4 |     1 | low      |
| D23 | A relayed wheel event can reach a common ancestor twice.                                                                                  | packages/labkit/src/canvas/CameraWheelContext.ts:26 (useCameraWheelSlot)                                |     5 |     1 | low      |
| D24 | HostActions leaves its dispatcher attached to a replaced host.                                                                            | packages/labkit/src/canvas/HostActions.tsx:48 (HostDispatch)                                            |     5 |     1 | medium   |
| D25 | A 2D camera with no tap callback still captures clicks                                                                                    | packages/labkit/src/canvas/CameraInput.tsx:236 (CameraDispatch)                                         |     6 |     5 | medium   |
| D26 | Orbit applies its touch policy to overlay controls                                                                                        | packages/labkit/src/canvas/Orbit.tsx:113 (Orbit)                                                        |     6 |     4 | medium   |
| D27 | A mounted camera can leave the trial's wheel slot empty                                                                                   | packages/labkit/src/canvas/CameraWheelContext.ts:64 (useCameraWheelSlot)                                |     6 |     4 | medium   |
| D28 | Replacing the orbit viewport resets its zoom reference                                                                                    | packages/labkit/src/canvas/Orbit.tsx:243 (OrbitDispatch)                                                |     6 |     4 | medium   |
| D29 | HostActions drops pointer opt-in when it joins a camera                                                                                   | packages/labkit/src/canvas/HostActions.tsx:53 (CameraJoin)                                              |     6 |     4 | medium   |
| D30 | A forwarded wheel can be consumed by an ancestor before it reaches the camera.                                                            | packages/labkit/src/canvas/CameraWheelContext.ts:24 (copyForCamera)                                     |     7 |     3 | medium   |
| D31 | An unclaimed annotation wheel skips a scrollable element under the annotation.                                                            | packages/labkit/src/canvas/CameraWheelContext.ts:56 (useCameraWheelSlot)                                |     8 |     1 | medium   |
| D32 | A contribution without pointer bindings turns on pointer capture.                                                                         | packages/labkit/src/canvas/CameraInput.tsx:236 (CameraDispatch)                                         |     8 |     1 | medium   |
| D33 | HostActions can join a registry other than the camera's.                                                                                  | packages/labkit/src/canvas/HostActions.tsx:109 (HostActions)                                            |     8 |     2 | medium   |
| D34 | Orbit detaches its public host ref on ordinary camera updates.                                                                            | packages/labkit/src/canvas/Orbit.tsx:158 (Orbit)                                                        |     8 |     1 | low      |
| D35 | A nested camera's pointer move is also published as a move of the outer camera.                                                           | packages/labkit/src/canvas/CameraInput.tsx:277 (usePublishPointer)                                      |     9 |     2 | medium   |
| D36 | CameraInput leaves its touch claims on a host element that has been replaced.                                                             | packages/labkit/src/canvas/CameraInput.tsx:251 (CameraDispatch)                                         |     9 |     1 | medium   |
