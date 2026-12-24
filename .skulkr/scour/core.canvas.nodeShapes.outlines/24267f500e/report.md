# core.canvas.nodeShapes.outlines: saturation

Repeated blind reviews of the area `core.canvas.nodeShapes.outlines` (6 files, 549 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.15. `skulkr scour report core.canvas.nodeShapes.outlines` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        4 |   4 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $0.27 |    $0.10 |     0.2 |
|   3 | codex  |       10 |   7 |       12 |   9 |   3 |       21.0 |    9.0 |    45.0% | $0.50 |    $0.08 |     1.9 |
|   4 | codex  |       11 |   2 |       14 |   5 |   6 |       15.6 |    1.6 |    10.7% | $0.47 |    $0.10 |     2.0 |
|   5 | codex  |        8 |   6 |       20 |  10 |   6 |       26.7 |    6.7 |    22.6% | $0.39 |    $0.09 |     1.7 |
|   6 | codex  |        9 |   1 |       22 |   8 |   8 |       25.3 |    3.3 |    13.3% | $0.37 |    $0.10 |     1.6 |
|   7 | codex  |        8 |   1 |       23 |   8 |   6 |       27.6 |    4.6 |    12.5% | $0.40 |    $0.11 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       13 |       15.1 |    2.1 |    11.1% |       – |
| all sources | Chao2     |        28 |       32 |        7.0 |    6.5 |    12.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                              | where                                                                                                                 | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Animated trim lets a square cap paint outside drawnBounds, which uses the authored trimmed stroke box                                                                               | packages/core/src/canvas/nodeShapes/pathPosePainter.ts:40                                                             |     1 |     1 | low      |
| D2  | A non-finite legacy polygon sides or star points count reaches the builder unvalidated and its vertex loop never ends, stalling painting                                            | packages/core/src/canvas/nodeShapes/shapePainter.ts:99                                                                |     – |     0 | medium   |
| D3  | Bounds ignore animated trim, so a square-capped smooth shape's cap overhang falls outside the reported drawn box                                                                    | packages/core/src/canvas/nodeShapes/shapePainter.ts:73                                                                |     – |     0 | medium   |
| D4  | strokedBounds includes the stroke ribbon for a stroke with no paint that only draws marker heads, overstating bounds                                                                | packages/core/src/canvas/nodeShapes/strokedBounds.ts:30 (strokedBounds)                                               |     – |     0 | medium   |
| D5  | A rect's or ellipse's drawn bounds grow every side by the widest per-vertex stroke width, not the width at each side                                                                | packages/core/src/canvas/nodeShapes/shapePainter.ts:83 (SHAPE_PAINTER.drawnBounds)                                    |     – |     0 | low      |
| D6  | kit:path-pose re-tessellates the stroke on every drawnBounds call                                                                                                                   | packages/core/src/canvas/nodeShapes/pathPosePainter.ts:37 (PATH_POSE_PAINTER.drawnBounds)                             |     – |     0 | low      |
| D7  | outsetPoseBox under-outsets a mitered { px } rect under a skewed screen map, so the drawn bounds fall short of the stroke.                                                          | packages/core/src/canvas/nodeShapes/strokedBounds.ts:139 (outsetPoseBox)                                              |     6 |     1 | medium   |
| D8  | strokedBounds pads an absolute path's drawn box by 2^-16 of its distance from the origin, which is far coarser than float32 precision                                               | packages/core/src/canvas/nodeShapes/strokedBounds.ts:67 (flattenFor, FINEST)                                          |     – |     0 | medium   |
| D9  | kit:shape draws data.sides/points unrounded and unclamped, so its path disagrees with the shape generator's counts                                                                  | packages/core/src/canvas/nodeShapes/shapePainter.ts:107 (pathForShape)                                                |     – |     0 | medium   |
| D10 | strokedBounds tessellates an infinite stroke width instead of returning null                                                                                                        | packages/core/src/canvas/nodeShapes/strokedBounds.ts:26 (strokedBounds)                                               |     – |     0 | low      |
| D11 | A polygon or star on a mirrored pose is drawn unmirrored                                                                                                                            | packages/core/src/canvas/nodeShapes/shapePainter.ts:98 (pathForShape)                                                 |     – |     0 | low      |
| D12 | Clicking in the middle of a dash gap picks an unfilled shape, because the pick outline test ignores the dash pattern                                                                | packages/core/src/canvas/nodeShapes/pickOutline.ts:55 (inkCovers)                                                     |     2 |     3 | medium   |
| D13 | A path-posed node with a single open segment and no fill or stroke cannot be picked on its centerline without a tolerance, though the fallback painter promises a grabbable outline | packages/core/src/canvas/nodeShapes/pathPosePainter.ts:30                                                             |     2 |     1 | medium   |
| D14 | Under a nonuniform view transform, an outlined screen-sized marker paints beyond its reported drawn box, because bounds pad the head's outline equally on both world axes           | packages/core/src/canvas/nodeShapes/strokedBounds.ts:48 (strokedBounds)                                               |     2 |     3 | medium   |
| D15 | Drawn bounds stay stale after a marker is registered, replaced or disposed, because the bounds caches do not key on the marker registry generation                                  | packages/core/src/canvas/nodeShapes/strokedBounds.ts:203 and packages/core/src/canvas/nodeShapes/strokedBounds.ts:235 |     2 |     3 | medium   |
| D16 | Painted strokes miss grabs on the inward side of their marker heads                                                                                                                 | packages/core/src/canvas/nodeShapes/pickOutline.ts:51 (inkCovers)                                                     |     3 |     2 | medium   |
| D17 | Drawn bounds miss marker heads that move with a trim                                                                                                                                | packages/core/src/canvas/nodeShapes/strokedBounds.ts:228 (drawnStrokeBounds)                                          |     3 |     2 | medium   |
| D18 | Marker-only hits resolve trim length after transforming the outline                                                                                                                 | packages/core/src/canvas/nodeShapes/pickOutline.ts:76 (headsCover)                                                    |     3 |     2 | medium   |
| D19 | Square cap corners are outside the stroke pick region                                                                                                                               | packages/core/src/canvas/nodeShapes/pickOutline.ts:59 (inkCovers)                                                     |     3 |     4 | medium   |
| D20 | A narrow section of a variable-width stroke picks as wide as its widest anchor                                                                                                      | packages/core/src/canvas/nodeShapes/pickOutline.ts:56 (inkCovers)                                                     |     3 |     4 | medium   |
| D21 | Marker-only picks cover blank space alongside a narrow marker                                                                                                                       | packages/core/src/canvas/nodeShapes/pickOutline.ts:81 (headsCover)                                                    |     3 |     5 | medium   |
| D22 | An animated square cap can extend past a sheared rectangle's drawn box                                                                                                              | packages/core/src/canvas/nodeShapes/strokedBounds.ts:149 (poseOutlineDrawnBounds)                                     |     3 |     2 | medium   |
| D23 | Rectangular Path poses drop declared vertex colors                                                                                                                                  | packages/core/src/canvas/nodeShapes/pathPosePainter.ts:25 (PATH_POSE_PAINTER.matches)                                 |     4 |     1 | medium   |
| D24 | Stroke bounds flatten curves more coarsely than the renderer, so the drawn box can disagree with the painted stroke                                                                 | packages/core/src/canvas/nodeShapes/strokedBounds.ts:77 (flattenAt)                                                   |     4 |     1 | low      |
| D25 | Picks on transformed undashed strokes measure the stroke width in world units instead of local units                                                                                | packages/core/src/canvas/nodeShapes/pickOutline.ts:56 (inkCovers)                                                     |     5 |     3 | medium   |
| D26 | A marker that inherits missing ribbon paint draws nothing but remains pickable                                                                                                      | packages/core/src/canvas/nodeShapes/pickOutline.ts:89 (headsCover)                                                    |     5 |     1 | medium   |
| D27 | Large markers widen the pick target along the entire undashed ribbon                                                                                                                | packages/core/src/canvas/nodeShapes/pickOutline.ts:57 (inkCovers)                                                     |     5 |     2 | medium   |
| D28 | Rotating an aligned dashed rectangle changes its pick dash pattern                                                                                                                  | packages/core/src/canvas/nodeShapes/pickOutline.ts:70 (dashedInkCovers)                                               |     5 |     2 | medium   |
| D29 | Drawn bounds miss the leading edge of an outer-aligned rectangular dash                                                                                                             | packages/core/src/canvas/nodeShapes/strokedBounds.ts:32 (strokedBounds)                                               |     5 |     3 | medium   |
| D30 | Animated trim can move marker ink outside the reported drawn bounds                                                                                                                 | packages/core/src/canvas/nodeShapes/strokedBounds.ts:252 (drawnStrokeBounds)                                          |     5 |     3 | medium   |
| D31 | A blank unfilled shape that paints nothing can intercept a pick within tolerance                                                                                                    | packages/core/src/canvas/nodeShapes/pickOutline.ts:58 (inkCovers)                                                     |     6 |     1 | medium   |
| D32 | Rect drawn bounds ignore a broad nib's narrow axis                                                                                                                                  | packages/core/src/canvas/nodeShapes/strokedBounds.ts:196 (reachesUnevenly)                                            |     7 |     1 | low      |
