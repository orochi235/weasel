# core.domains.viewports: saturation

Repeated blind reviews of the area `core.domains.viewports` (19 files, 1457 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D18 has been found 6 times, so it goes to a spot fix first. The next defect should cost about $0.36. `skulkr ledger report core.domains.viewports` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.1 |
|   2 | codex  |        9 |   9 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.33 |    $0.05 |     1.4 |
|   3 | codex  |        9 |   2 |       12 |   5 |   7 |       13.2 |    1.2 |    11.0% | $0.33 |    $0.07 |     1.5 |
|   4 | codex  |       10 |   2 |       14 |   5 |   3 |       17.1 |    3.1 |    12.3% | $0.33 |    $0.09 |     1.5 |
|   5 | codex  |        8 |   2 |       15 |   6 |   2 |       22.2 |    7.2 |    14.3% | $0.31 |    $0.10 |     1.2 |
|   6 | codex  |        9 |   1 |       16 |   7 |   1 |       24.8 |    8.8 |    15.0% | $0.31 |    $0.11 |     1.4 |
|   7 | codex  |       11 |  10 |       26 |  17 |   1 |       84.3 |   58.3 |    30.9% | $0.63 |    $0.09 |     4.1 |
|   8 | codex  |        7 |   2 |       28 |  14 |   6 |       42.3 |   14.3 |    20.4% | $0.55 |    $0.11 |     3.2 |
|   9 | codex  |        7 |   2 |       30 |  14 |   5 |       47.4 |   17.4 |    18.9% | $0.62 |    $0.12 |     4.0 |
|  10 | codex  |        7 |   2 |       32 |  15 |   4 |       57.3 |   25.3 |    18.9% | $0.64 |    $0.13 |     4.1 |
|  11 | codex  |        9 |   1 |       33 |  14 |   4 |       55.3 |   22.3 |    15.8% | $0.59 |    $0.15 |     3.8 |
|  12 | codex  |        9 |   2 |       35 |  16 |   3 |       74.1 |   39.1 |    16.6% | $0.63 |    $0.16 |     4.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       19 |       35.9 |   16.9 |    16.9% |       – |
| all sources | Chao2     |        13 |       35 |       12.0 |   26.0 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                              | where                                                                                                                       | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | stop after a scene switch commits the old scene's preview poses into the new scene, writing A's pose into B                         | packages/core/src/domains/poseRun/usePoseRun.ts:118 (usePoseRun stop/commit)                                                |     1 |     1 | medium   |
| D2  | Canceling from a pose producer can leave a frozen preview behind                                                                    | packages/core/src/domains/poseRun/usePoseRun.ts:157 (tick)                                                                  |     2 |     5 | medium   |
| D3  | Presentation can repeatedly advance to the same page                                                                                | packages/core/src/domains/presentation/presentationStep.ts:59 (pageShown)                                                   |     2 |     5 | medium   |
| D4  | A zero-area page claims presentation keys without moving the camera                                                                 | packages/core/src/domains/presentation/presentationContribution.ts:73 (presentationAction)                                  |     2 |     3 | medium   |
| D5  | Entered operand outlines can show geometry clipped out of the boolean input                                                         | packages/core/src/domains/selection/enteredOperands.ts:26 (enteredOperandOutlines)                                          |     2 |     1 | medium   |
| D6  | Read-only CanvasViews still offer marker drag targets                                                                               | packages/core/src/domains/viewports/viewMarker.ts:113 (grabViewMarker)                                                      |     2 |     1 | medium   |
| D7  | Replacing a marker's external source leaves its redraw listener on the old source                                                   | packages/core/src/domains/viewports/viewMarker.ts:61 (createViewMarkerLayer)                                                |     2 |     5 | medium   |
| D8  | Off-frame marker area can make its visible interior undraggable                                                                     | packages/core/src/domains/viewports/viewMarker.ts:120 (grabViewMarker)                                                      |     2 |     5 | medium   |
| D9  | Viewport accepts incompatible source data types without a mapper                                                                    | packages/core/src/domains/viewports/viewportLayer.ts:114 (createViewportLayer)                                              |     2 |     5 | medium   |
| D10 | A thunked viewport stack draws replacement layers without subscribing to them                                                       | packages/core/src/domains/viewports/viewportLayer.ts:123 (createViewportLayer)                                              |     2 |     3 | medium   |
| D11 | A kept descendant can be removed with a hidden source group                                                                         | packages/core/src/domains/pathEffects/hiddenSources.ts:47 (hiddenSourcesTakenWith)                                          |     3 |     4 | medium   |
| D12 | A pose run previews a move that it refuses to commit for locked nodes                                                               | packages/core/src/domains/poseRun/usePoseRun.ts:160 (tick)                                                                  |     3 |     2 | medium   |
| D13 | Exact aim fitting and marker outlines disagree for a framed rectangle                                                               | packages/core/src/domains/viewports/aim.ts:67 (rectAim.outlineIn)                                                           |     4 |     1 | medium   |
| D14 | Invoking the marker drag with a different affordance payload throws on movement                                                     | packages/core/src/domains/viewports/viewMarkerDrag.ts:36 (createViewMarkerDragAction)                                       |     4 |     1 | low      |
| D15 | The presentation step action accepts conflicting destinations                                                                       | packages/core/src/domains/presentation/presentationContribution.ts:44 (requestOf)                                           |     5 |     3 | low      |
| D16 | An exact aim fit is oversized for a subpixel frame                                                                                  | packages/core/src/domains/viewports/aim.ts:115 (viewForAim)                                                                 |     5 |     1 | low      |
| D17 | A stale pose hold suppresses the commit callback after switching scenes                                                             | packages/core/src/domains/poseRun/usePoseRun.ts:117 (release), packages/core/src/domains/poseRun/usePoseRun.ts:123 (commit) |     6 |     1 | low      |
| D18 | A pose run can cover a gesture override acquired during frame production                                                            | packages/core/src/domains/poseRun/usePoseRun.ts:189 (tick)                                                                  |     7 |     6 | medium   |
| D19 | Rapid presentation steps can zoom back in with the zoom-out-only fit                                                                | packages/core/src/domains/presentation/presentationStep.ts:112 (stepPresentation)                                           |     7 |     1 | medium   |
| D20 | A marker drag gives a replacement source the previous source's aim                                                                  | packages/core/src/domains/viewports/viewMarker.ts:170 (grabViewMarker)                                                      |     7 |     6 | medium   |
| D21 | Entered boolean chrome reads stored visibility while the boolean reads preview visibility                                           | packages/core/src/domains/selection/enteredOperands.ts:30 (enteredOperandOutlines)                                          |     7 |     4 | medium   |
| D22 | Reparenting can change entered-group scope without invalidating it                                                                  | packages/core/src/domains/selection/enteredGroupScope.ts:40 (createEnteredGroupScope)                                       |     7 |     5 | medium   |
| D23 | Custom presentation pages still require a scene dependency                                                                          | packages/core/src/domains/presentation/presentationContribution.ts:69 (presentationAction)                                  |     7 |     1 | low      |
| D24 | Hidden-source chrome can reveal a source the effect no longer hides                                                                 | packages/core/src/domains/pathEffects/useEffectSourcesLayer.ts:36 (useEffectSourcesLayer)                                   |     7 |     1 | low      |
| D25 | Marker hit testing treats clipped-away frame area as available to the view                                                          | packages/core/src/domains/viewports/viewMarker.ts:158 (grabViewMarker)                                                      |     7 |     2 | medium   |
| D26 | Marker dragging drops the pointer-up position                                                                                       | packages/core/src/domains/viewports/viewMarkerDrag.ts:45 (createViewMarkerDragAction)                                       |     7 |     5 | medium   |
| D27 | Scene replacement can call the pose producer after synchronous cancellation                                                         | packages/core/src/domains/poseRun/usePoseRun.ts:181 (tick)                                                                  |     7 |     3 | medium   |
| D28 | Relative presentation steps get stuck on pages with identical fits                                                                  | packages/core/src/domains/presentation/presentationStep.ts:71 (pageShown)                                                   |     8 |     4 | medium   |
| D29 | A path effect reads a turned derived source at its unturned outline                                                                 | packages/core/src/domains/pathEffects/readSource.ts:45 (readShape)                                                          |     8 |     2 | medium   |
| D30 | The marker hit predicate throws on non-string discriminators                                                                        | packages/core/src/domains/viewports/viewMarkerDrag.ts:22 (isViewMarkerHit)                                                  |     9 |     1 | low      |
| D31 | A painter's effect items are discarded when it has no silhouette                                                                    | packages/core/src/domains/pathEffects/readSource.ts:28 (readEffectSource)                                                   |     9 |     1 | low      |
| D32 | An entered boolean group's own clip is ignored by its operand outlines                                                              | packages/core/src/domains/selection/enteredOperands.ts:42 (enteredOperandOutlines)                                          |    10 |     3 | medium   |
| D33 | The documented present.go end request is rejected by typed callers                                                                  | packages/core/src/domains/presentation/presentationContribution.ts:108 (createPresentationContribution)                     |    10 |     1 | low      |
| D34 | A custom presentation page provider can read deps the action never supplies                                                         | packages/core/src/domains/presentation/presentationContribution.ts:22 (PresentationOptions)                                 |    11 |     1 | low      |
| D35 | Delete can strand hidden group sources that would be safe to remove together                                                        | packages/core/src/domains/pathEffects/hiddenSources.ts:52 (hiddenSourcesTakenWith)                                          |    12 |     1 | low      |
| D36 | Presentation consumes navigation keys on a controlled canvas with no view writer, so the keys are claimed without moving the camera | packages/core/src/domains/presentation/presentationContribution.ts:72 (presentationAction)                                  |    12 |     1 | medium   |
