# labkit.canvas.camera: saturation

Repeated blind reviews of the area `labkit.canvas.camera` (17 files, 994 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.1%). The next defect should cost about $0.11. `skulkr scour report labkit.canvas.camera` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |  11 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.31 |    $0.03 |     2.4 |
|   3 | codex  |       13 |   4 |       16 |   7 |   9 |       17.8 |    1.8 |    12.3% | $0.35 |    $0.04 |     2.4 |
|   4 | codex  |       14 |   4 |       20 |   9 |   2 |       35.2 |   15.2 |    19.6% | $0.36 |    $0.05 |     2.8 |
|   5 | codex  |       11 |   2 |       22 |  10 |   3 |       35.3 |   13.3 |    17.1% | $0.33 |    $0.06 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       22 |       42.8 |   20.8 |    17.1% |       – |
| all sources | Chao2     |         6 |       22 |        5.0 |   20.8 |    17.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                               | where                                                                         | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Orbit zoom adapter without home divides current distance by itself, so it always reports 100% and resetting cannot restore the opening magnification | packages/labkit/src/canvas/orbitZoom.ts:14                                    |     3 |     2 | medium   |
| D2  | Layer scheduler restores context only on normal return, so a throwing render callback leaves its save and clip on the stack for later redraws        | packages/labkit/src/canvas/useLayerScheduler.ts:80                            |     2 |     4 | medium   |
| D3  | useRegisteredCamera omits the server snapshot to useSyncExternalStore, so server rendering throws                                                    | packages/labkit/src/canvas/cameraRegistry.ts:40 (useRegisteredCamera)         |     2 |     4 | medium   |
| D4  | Replacing one layer descriptor unnecessarily repaints every visible layer.                                                                           | packages/labkit/src/canvas/useLayerScheduler.ts (useLayerScheduler)           |     1 |     1 | low      |
| D5  | A drag starting on the outer Stage can pan the inner Stage's camera.                                                                                 | packages/labkit/src/canvas/cameraScope.tsx:41 (CameraScope)                   |     2 |     4 | medium   |
| D6  | In touch-only pinch mode, the browser can cancel a two-finger pan-and-pinch gesture.                                                                 | packages/labkit/src/canvas/cameraTouch.less:9 (scroll touch-action rule)      |     2 |     3 | medium   |
| D7  | Duplicate camera contribution IDs leave the earlier contribution partially installed.                                                                | packages/labkit/src/canvas/cameraContributions.ts:69 (useCameraContributions) |     2 |     4 | medium   |
| D8  | Mounting an unused camera displaces the camera the user last activated.                                                                              | packages/labkit/src/canvas/cameraRegistry.ts:58 (usePublishCamera)            |     2 |     4 | medium   |
| D9  | The camera transform and coordinate helpers handle invalid zoom differently.                                                                         | packages/labkit/src/canvas/worldSpec.ts:49 (applyCamera)                      |     2 |     4 | low      |
| D10 | Focusing clipped Stage content shifts the DOM without moving the camera.                                                                             | packages/labkit/src/canvas/Stage.less:5 (.lk-stage)                           |     2 |     4 | medium   |
| D11 | A throwing paint callback prevents subsequent layers from painting.                                                                                  | packages/labkit/src/canvas/useLayerScheduler.ts:80 (useLayerScheduler)        |     2 |     2 | medium   |
| D12 | Removing a theme color from the spec leaves it in the returned record.                                                                               | packages/labkit/src/canvas/useThemeColors.ts:30 (useThemeColors)              |     2 |     4 | low      |
| D13 | Vertically stretched frames leave the canvas backing store undersampled.                                                                             | packages/labkit/src/canvas/hostBox.ts:52 (embedScale)                         |     2 |     1 | low      |
| D14 | A collapsed transform produces unusable host dimensions and coordinates.                                                                             | packages/labkit/src/canvas/hostBox.ts:27 (hostBox)                            |     3 |     2 | low      |
| D15 | Clamping zoom can flip the Y axis of a y-up view.                                                                                                    | packages/labkit/src/canvas/cameraView.ts:45 (clampZoomAbout)                  |     3 |     1 | medium   |
| D16 | A NaN zoom request bypasses the advertised camera range.                                                                                             | packages/labkit/src/canvas/cameraZoom.ts:19 (zoomCameraTo)                    |     3 |     1 | low      |
| D17 | An invalid contribution action leaves earlier registrations installed.                                                                               | packages/labkit/src/canvas/cameraContributions.ts:51 (useCameraContributions) |     4 |     1 | low      |
| D18 | Removed layers accumulate in the dirty set while the stack stays hidden.                                                                             | packages/labkit/src/canvas/useLayerScheduler.ts:50 (useLayerScheduler)        |     4 |     1 | low      |
| D19 | Disabling camera drag lets native scrolling cancel contributed drags.                                                                                | packages/labkit/src/canvas/Stage.tsx:153 (Stage)                              |     4 |     1 | medium   |
| D20 | Orbit zoom reports two different magnifications for the same externally supplied camera.                                                             | packages/labkit/src/canvas/orbitZoom.ts:47 (orbitZoomView)                    |     4 |     1 | medium   |
| D21 | Canvas redraws retain the previous frame's current path.                                                                                             | packages/labkit/src/canvas/useLayerScheduler.ts:79 (useLayerScheduler)        |     5 |     1 | medium   |
| D22 | A stage's touch policy disables native scrolling inside its overlay.                                                                                 | packages/labkit/src/canvas/Stage.tsx:153 (Stage)                              |     5 |     1 | medium   |
