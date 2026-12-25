# core.domains.viewports: saturation

Repeated blind reviews of the area `core.domains.viewports` (18 files, 1457 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report core.domains.viewports` rewrites this file from the ledger.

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
|   5 | codex  |        8 |   2 |       16 |   7 |   2 |       25.8 |    9.8 |    16.6% | $0.31 |    $0.09 |     1.2 |
|   6 | codex  |        9 |   1 |       17 |   7 |   2 |       27.2 |   10.2 |    13.7% | $0.31 |    $0.11 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       23.2 |    7.2 |    11.4% |       – |
| all sources | Chao2     |         7 |       17 |        6.0 |    5.1 |    10.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                                                                       | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | stop after a scene switch commits the old scene's preview poses into the new scene, writing A's pose into B | packages/core/src/domains/poseRun/usePoseRun.ts:118 (usePoseRun stop/commit)                                                |     1 |     1 | medium   |
| D2  | Canceling from a pose producer can leave a frozen preview behind                                            | packages/core/src/domains/poseRun/usePoseRun.ts:157 (tick)                                                                  |     2 |     5 | medium   |
| D3  | Presentation can repeatedly advance to the same page                                                        | packages/core/src/domains/presentation/presentationStep.ts:59 (pageShown)                                                   |     2 |     5 | medium   |
| D4  | A zero-area page claims presentation keys without moving the camera                                         | packages/core/src/domains/presentation/presentationContribution.ts:73 (presentationAction)                                  |     2 |     3 | medium   |
| D5  | Entered operand outlines can show geometry clipped out of the boolean input                                 | packages/core/src/domains/selection/enteredOperands.ts:26 (enteredOperandOutlines)                                          |     2 |     1 | medium   |
| D6  | Read-only CanvasViews still offer marker drag targets                                                       | packages/core/src/domains/viewports/viewMarker.ts:113 (grabViewMarker)                                                      |     2 |     1 | medium   |
| D7  | Replacing a marker's external source leaves its redraw listener on the old source                           | packages/core/src/domains/viewports/viewMarker.ts:61 (createViewMarkerLayer)                                                |     2 |     5 | medium   |
| D8  | Off-frame marker area can make its visible interior undraggable                                             | packages/core/src/domains/viewports/viewMarker.ts:120 (grabViewMarker)                                                      |     2 |     5 | medium   |
| D9  | Viewport accepts incompatible source data types without a mapper                                            | packages/core/src/domains/viewports/viewportLayer.ts:114 (createViewportLayer)                                              |     2 |     5 | medium   |
| D10 | A thunked viewport stack draws replacement layers without subscribing to them                               | packages/core/src/domains/viewports/viewportLayer.ts:123 (createViewportLayer)                                              |     2 |     3 | medium   |
| D11 | A kept descendant can be removed with a hidden source group                                                 | packages/core/src/domains/pathEffects/hiddenSources.ts:47 (hiddenSourcesTakenWith)                                          |     3 |     4 | medium   |
| D12 | A pose run previews a move that it refuses to commit for locked nodes                                       | packages/core/src/domains/poseRun/usePoseRun.ts:160 (tick)                                                                  |     3 |     2 | medium   |
| D13 | Exact aim fitting and marker outlines disagree for a framed rectangle                                       | packages/core/src/domains/viewports/aim.ts:67 (rectAim.outlineIn)                                                           |     4 |     1 | medium   |
| D14 | Invoking the marker drag with a different affordance payload throws on movement                             | packages/core/src/domains/viewports/viewMarkerDrag.ts:36 (createViewMarkerDragAction)                                       |     4 |     1 | low      |
| D15 | The presentation step action accepts conflicting destinations                                               | packages/core/src/domains/presentation/presentationContribution.ts:44 (requestOf)                                           |     5 |     2 | low      |
| D16 | An exact aim fit is oversized for a subpixel frame                                                          | packages/core/src/domains/viewports/aim.ts:115 (viewForAim)                                                                 |     5 |     1 | low      |
| D17 | A stale pose hold suppresses the commit callback after switching scenes                                     | packages/core/src/domains/poseRun/usePoseRun.ts:117 (release), packages/core/src/domains/poseRun/usePoseRun.ts:123 (commit) |     6 |     1 | low      |
