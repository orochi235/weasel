# editing.chrome: saturation

Repeated blind reviews of the area `editing.chrome` (16 files, 1341 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report editing.chrome` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        2 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.14 |    $0.15 |     0.2 |
|   3 | codex  |        9 |   9 |       11 |  10 |   1 |       26.0 |   15.0 |    75.8% | $0.37 |    $0.06 |     1.5 |
|   4 | codex  |       11 |   7 |       18 |  13 |   5 |       30.7 |   12.7 |    45.0% | $0.36 |    $0.06 |     1.6 |
|   5 | codex  |       11 |   3 |       21 |  12 |   5 |       32.5 |   11.5 |    29.2% | $0.41 |    $0.07 |     1.6 |
|   6 | codex  |        9 |   1 |       22 |  10 |   6 |       28.9 |    6.9 |    18.8% | $0.40 |    $0.08 |     1.7 |
|   7 | codex  |       10 |   2 |       24 |  10 |   7 |       30.1 |    6.1 |    15.3% | $0.39 |    $0.09 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       22 |       27.4 |    5.4 |    13.5% |       – |
| all sources | Chao2     |         7 |       24 |        7.0 |    6.1 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                        | where                                                                      | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Selection outline cache key omits stroke cap, so a cap-only change on an open path reuses the stale outline band              | packages/editing/src/chrome/shapeOutline.ts:95                             |     1 |     2 | low      |
| D2  | Unfilled foreground shape occludes a selected outline through its empty interior because the mask fills the closed silhouette | packages/editing/src/chrome/outlineMask.ts:60                              |     2 |     1 | medium   |
| D3  | Shape-following dilation fills hollow shapes before cutting out their ink, so the outline ignores the hollow interior         | packages/editing/src/chrome/shapeHighlight.ts:77 (inkCommandOf)            |     3 |     5 | medium   |
| D4  | A foreground shape with an inner-only stroke fails to hide a selected outline behind it                                       | packages/editing/src/chrome/outlineMask.ts:60 (occludersOf)                |     3 |     5 | medium   |
| D5  | A rotated derived shape can reuse a cached edge at its old orientation                                                        | packages/editing/src/chrome/shapeOutline.ts:148 (edgeOfReach)              |     3 |     2 | medium   |
| D6  | Shape outline benchmark writes a literal backslash-n between records instead of a newline                                     | packages/editing/src/chrome/shapeOutline.bench.ts:120 (benchmark test)     |     3 |     1 | low      |
| D7  | Shape-following outlines silently cap their configured width                                                                  | packages/editing/src/chrome/shapeHighlight.ts:67 (inkOutlineCommands)      |     3 |     4 | medium   |
| D8  | Shape-following overlay ignores a caller's null pose                                                                          | packages/editing/src/chrome/overlay.ts:235 (buildSelectionLayer)           |     3 |     3 | medium   |
| D9  | Outline masks use scene order even when the drawing view reverses its layers, so the wrong shapes count as occluders          | packages/editing/src/chrome/outlineMask.ts:47 (occludersOf)                |     3 |     2 | medium   |
| D10 | Moving an occluder through the pose resolver leaves its mask behind at the old position                                       | packages/editing/src/chrome/outlineMask.ts:152 (createOutlineMasker)       |     3 |     4 | medium   |
| D11 | The mask search can miss occluding ink within the outline's screen width under anisotropic zoom                               | packages/editing/src/chrome/outlineMask.ts:155 (createOutlineMasker)       |     3 |     5 | medium   |
| D12 | Shape-following dilation ignores the selection stroke's trim                                                                  | packages/editing/src/chrome/shapeHighlight.ts:22 (growsInk)                |     4 |     2 | medium   |
| D13 | Outline masking hides the outline in the gaps of an occluder's dashes                                                         | packages/editing/src/chrome/outlineMask.ts:66 (occludersOf)                |     4 |     1 | medium   |
| D14 | Split mask draws introduce outlines inside overlapping selected ink                                                           | packages/editing/src/chrome/outlineMask.ts:200 (maskedOutlineCommands)     |     4 |     1 | medium   |
| D15 | Explicit outline IDs disappear when the handle selection is empty                                                             | packages/editing/src/chrome/overlay.ts:197 (buildSelectionLayer)           |     4 |     3 | medium   |
| D16 | The resize cursor fallback keeps the unrotated axis                                                                           | packages/editing/src/chrome/affordances/cornerResize.ts:143 (resizeCursor) |     4 |     2 | low      |
| D17 | The rotation badge paints beyond its grab square                                                                              | packages/editing/src/chrome/rotationBadge.ts:27 (rotationHandleCommands)   |     4 |     2 | medium   |
| D18 | Open silhouettes with visible fill can fall back to a box outline                                                             | packages/editing/src/chrome/shapeOutline.ts:130 (inkReachOf)               |     4 |     1 | medium   |
| D19 | A collapsed skewed box can produce nonfinite selection outline vertices                                                       | packages/editing/src/chrome/overlay.ts:145 (screenCorners)                 |     5 |     1 | low      |
| D20 | Derived path outlines discard the paths' part-specific stroke information                                                     | packages/editing/src/chrome/shapeOutline.ts:127 (inkReachOf)               |     5 |     2 | medium   |
| D21 | Container resize leaf poses only apply when resolving the resize root                                                         | packages/editing/src/chrome/selectionPose.ts:124 (composeSelectionPose)    |     5 |     1 | low      |
| D22 | Resizing a nonsquare star preview carries the outline to a different shape than the one drawn                                 | packages/editing/src/chrome/edgeCarry.ts:15 (edgeCarryFor)                 |     6 |     1 | medium   |
| D23 | Shape-following dilation drops the outline stroke's explicit join                                                             | packages/editing/src/chrome/shapeHighlight.ts:24 (growsInk)                |     7 |     1 | medium   |
| D24 | Chrome omits the current pose when asking for a pose-dependent derived path                                                   | packages/editing/src/chrome/selectionPose.ts:51 (boxReader)                |     7 |     1 | medium   |
