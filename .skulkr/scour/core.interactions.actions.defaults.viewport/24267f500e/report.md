# core.interactions.actions.defaults.viewport: saturation

Repeated blind reviews of the area `core.interactions.actions.defaults.viewport` (7 files, 755 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.31. `skulkr scour report core.interactions.actions.defaults.viewport` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.32 |    $0.08 |     1.4 |
|   3 | codex  |        4 |   3 |       10 |   9 |   1 |       22.0 |   12.0 |    73.6% | $0.29 |    $0.08 |     1.2 |
|   4 | codex  |        6 |   1 |       11 |   6 |   4 |       14.4 |    3.4 |    24.4% | $0.27 |    $0.10 |     1.1 |
|   5 | codex  |        5 |   1 |       12 |   6 |   2 |       19.2 |    7.2 |    22.4% | $0.35 |    $0.12 |     1.5 |
|   6 | codex  |        6 |   0 |       12 |   3 |   4 |       12.9 |    0.9 |     6.7% | $0.29 |    $0.14 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       11.4 |    0.4 |     3.6% |       – |
| all sources | Chao2     |         7 |       12 |        6.0 |    0.3 |     3.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                        | where                                                                                                 | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A drag coast converts release velocity using the pre-zoom base scale after an external zoom before pointer-up, so the fling travels at the wrong screen speed | packages/core/src/interactions/actions/defaults/viewportDragPan.ts:148                                |     1 |     1 | low      |
| D2  | Axis-locked viewport zoom changes the locked axis when its scale is outside the clamp                                                                         | packages/core/src/interactions/actions/defaults/viewportZoom.ts:178 (createViewportZoomAction)        |     2 |     5 | medium   |
| D3  | Axis-locked touch zoom rescales the locked axis during a pinch                                                                                                | packages/core/src/interactions/actions/defaults/touchZoom.ts:80 (createTouchZoomAction)               |     2 |     3 | medium   |
| D4  | Empty Fit Content resets the locked axis                                                                                                                      | packages/core/src/interactions/actions/defaults/viewportZoom.ts:211 (createViewportZoomAction)        |     2 |     1 | medium   |
| D5  | Configured wheel pan loses its axis lock on imperative invocation                                                                                             | packages/core/src/interactions/actions/defaults/viewportWheelPan.ts:62 (createViewportWheelPanAction) |     2 |     2 | low      |
| D6  | Axis-locked Fit Content uses the unrotated extent of a framed line                                                                                            | packages/core/src/interactions/actions/defaults/viewportZoom.ts:233 (holdFitToAxis)                   |     2 |     4 | medium   |
| D7  | Tool activation reports success when invoked without a tool                                                                                                   | packages/core/src/interactions/actions/defaults/toolActivate.ts:64 (createToolActivateAction)         |     2 |     1 | low      |
| D8  | Drag pan drops movement reported only on pointer release                                                                                                      | packages/core/src/interactions/actions/defaults/viewportDragPan.ts:142 (viewportDragPanAction onEnd)  |     3 |     3 | medium   |
| D9  | A zoom trigger with an empty options object reports success without zooming                                                                                   | packages/core/src/interactions/actions/defaults/viewportZoom.ts:154 (createViewportZoomAction)        |     3 |     2 | low      |
| D10 | Axis-locked Fit Content can move the camera while its host is collapsed                                                                                       | packages/core/src/interactions/actions/defaults/viewportZoom.ts:209 (createViewportZoomAction)        |     3 |     3 | low      |
| D11 | Dragging back from a camera bound has a dead zone                                                                                                             | packages/core/src/interactions/actions/defaults/viewportDragPan.ts:127 (viewportDragPanAction)        |     4 |     2 | medium   |
| D12 | A pinch that starts with coincident contacts jumps to maximum zoom                                                                                            | packages/core/src/interactions/actions/defaults/touchZoom.ts:56 (createTouchZoomAction)               |     5 |     2 | low      |
