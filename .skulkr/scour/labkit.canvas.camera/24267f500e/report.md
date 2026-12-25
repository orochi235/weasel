# labkit.canvas.camera: saturation

Repeated blind reviews of the area `labkit.canvas.camera` (22 files, 994 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report labkit.canvas.camera` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |   9 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.31 |    $0.03 |     2.4 |
|   3 | codex  |       13 |   3 |       16 |   7 |   9 |       17.8 |    1.8 |    12.3% | $0.35 |    $0.04 |     2.4 |
|   4 | codex  |       14 |   4 |       20 |   9 |   2 |       35.2 |   15.2 |    19.6% | $0.36 |    $0.05 |     2.8 |
|   5 | codex  |       11 |   2 |       22 |  10 |   3 |       35.3 |   13.3 |    17.1% | $0.33 |    $0.06 |     2.3 |
|   6 | codex  |        6 |   6 |       28 |  16 |   3 |       63.6 |   35.6 |    26.1% | $0.30 |    $0.06 |     1.1 |
|   7 | codex  |        8 |   4 |       32 |  17 |   6 |       52.6 |   20.6 |    23.8% | $0.39 |    $0.06 |     1.7 |
|   8 | codex  |        7 |   3 |       35 |  19 |   4 |       74.5 |   39.5 |    25.2% | $0.35 |    $0.07 |     1.4 |
|   9 | codex  |        6 |   2 |       37 |  20 |   4 |       81.4 |   44.4 |    24.7% | $0.36 |    $0.07 |     1.4 |
|  10 | codex  |        5 |   1 |       38 |  20 |   5 |       74.0 |   36.0 |    23.1% | $0.37 |    $0.08 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       36.0 |   20.0 |    29.3% |       – |
| all sources | Chao2     |        11 |       38 |       10.0 |   45.5 |    22.6% |       – |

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
| D23 | Touch pinch suppression crosses overlay and camera boundaries                                                                                        | packages/labkit/src/canvas/cameraTouchClaims.ts:29 (useTouchClaims)           |     6 |     5 | medium   |
| D24 | Enabling one-finger camera drag disables native pinch even when touch pinch is off                                                                   | packages/labkit/src/canvas/cameraGestures.ts:66 (touchMode)                   |     6 |     1 | medium   |
| D25 | Opposing frame and stage scales overallocate the canvas backing store                                                                                | packages/labkit/src/canvas/measuredBox.ts:62 (useMeasuredBox)                 |     6 |     1 | low      |
| D26 | Vertical writing mode swaps the measured canvas dimensions                                                                                           | packages/labkit/src/canvas/measuredBox.ts:53 (useMeasuredBox)                 |     6 |     5 | medium   |
| D27 | Base DPR can exceed the documented backing pixel cap                                                                                                 | packages/labkit/src/canvas/measuredBox.ts:19 (backingDensity)                 |     6 |     1 | low      |
| D28 | A thrown layer render can leave a clip and saved state behind                                                                                        | packages/labkit/src/canvas/useLayerScheduler.ts:52 (paintLayer)               |     6 |     4 | medium   |
| D29 | Control-wheel trackpad pinches still zoom with trackpad pinch disabled on Windows and Linux                                                          | packages/labkit/src/canvas/cameraActions.ts:77 (useCameraActions)             |     7 |     2 | medium   |
| D30 | A context-menu-only camera skips the recognizer that opens menus on long press                                                                       | packages/labkit/src/canvas/cameraPointerDemand.ts:21 (needsPress)             |     7 |     2 | medium   |
| D31 | Changing the stage content size can leave positioned tiles at stale surface coordinates                                                              | packages/labkit/src/canvas/Stage.tsx:127 (Stage)                              |     7 |     1 | medium   |
| D32 | Fractional borders shift the camera's pointer origin away from the canvas origin                                                                     | packages/labkit/src/canvas/hostBox.ts:20 (bordersOf)                          |     7 |     3 | low      |
| D33 | Unused contribution views and markers can prevent a camera from mounting                                                                             | packages/labkit/src/canvas/cameraContributions.ts:61 (useCameraContributions) |     8 |     1 | medium   |
| D34 | The resize fallback mistakes a content box for a border box                                                                                          | packages/labkit/src/canvas/measuredBox.ts:54 (useMeasuredBox)                 |     8 |     1 | low      |
| D35 | Fractional backing dimensions can retain pixels at the canvas edge                                                                                   | packages/labkit/src/canvas/useLayerScheduler.ts:45 (paintLayer)               |     8 |     1 | low      |
| D36 | Stage misses viewport resizes caused only by a padding change                                                                                        | packages/labkit/src/canvas/Stage.tsx:119 (Stage)                              |     9 |     1 | low      |
| D37 | Orbit zoom can also change the viewing angle                                                                                                         | packages/labkit/src/canvas/orbitZoom.ts:46 (orbitZoomView)                    |     9 |     1 | low      |
| D38 | A nested camera still runs gestures it explicitly disables, because it inherits them from the enclosing scope                                        | packages/labkit/src/canvas/cameraScope.tsx:70 (CameraScope)                   |    10 |     1 | medium   |
