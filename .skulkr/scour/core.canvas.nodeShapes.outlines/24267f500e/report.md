# core.canvas.nodeShapes.outlines: saturation

Repeated blind reviews of the area `core.canvas.nodeShapes.outlines` (6 files, 549 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (16.6%). `skulkr scour report core.canvas.nodeShapes.outlines` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        3 |        4.5 |    1.5 |    50.0% |       – |
| claude      | Chao2     |        20 |        9 |       12.8 |    3.8 |    11.9% |       – |
| all sources | Chao2     |        22 |       11 |        1.0 |    8.6 |    16.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                     | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Animated trim lets a square cap paint outside drawnBounds, which uses the authored trimmed stroke box                                    | packages/core/src/canvas/nodeShapes/pathPosePainter.ts:40                                 |     1 |     1 | low      |
| D2  | A non-finite legacy polygon sides or star points count reaches the builder unvalidated and its vertex loop never ends, stalling painting | packages/core/src/canvas/nodeShapes/shapePainter.ts:99                                    |     – |     0 | medium   |
| D3  | Bounds ignore animated trim, so a square-capped smooth shape's cap overhang falls outside the reported drawn box                         | packages/core/src/canvas/nodeShapes/shapePainter.ts:73                                    |     – |     0 | medium   |
| D4  | strokedBounds includes the stroke ribbon for a stroke with no paint that only draws marker heads, overstating bounds                     | packages/core/src/canvas/nodeShapes/strokedBounds.ts:30 (strokedBounds)                   |     – |     0 | medium   |
| D5  | A rect's or ellipse's drawn bounds grow every side by the widest per-vertex stroke width, not the width at each side                     | packages/core/src/canvas/nodeShapes/shapePainter.ts:83 (SHAPE_PAINTER.drawnBounds)        |     – |     0 | low      |
| D6  | kit:path-pose re-tessellates the stroke on every drawnBounds call                                                                        | packages/core/src/canvas/nodeShapes/pathPosePainter.ts:37 (PATH_POSE_PAINTER.drawnBounds) |     – |     0 | low      |
| D7  | outsetPoseBox under-outsets a mitered { px } rect under a skewed screen map, so the drawn bounds fall short of the stroke.               | packages/core/src/canvas/nodeShapes/strokedBounds.ts:139 (outsetPoseBox)                  |     – |     0 | low      |
| D8  | strokedBounds pads an absolute path's drawn box by 2^-16 of its distance from the origin, which is far coarser than float32 precision    | packages/core/src/canvas/nodeShapes/strokedBounds.ts:67 (flattenFor, FINEST)              |     – |     0 | medium   |
| D9  | kit:shape draws data.sides/points unrounded and unclamped, so its path disagrees with the shape generator's counts                       | packages/core/src/canvas/nodeShapes/shapePainter.ts:107 (pathForShape)                    |     – |     0 | medium   |
| D10 | strokedBounds tessellates an infinite stroke width instead of returning null                                                             | packages/core/src/canvas/nodeShapes/strokedBounds.ts:26 (strokedBounds)                   |     – |     0 | low      |
| D11 | A polygon or star on a mirrored pose is drawn unmirrored                                                                                 | packages/core/src/canvas/nodeShapes/shapePainter.ts:98 (pathForShape)                     |     – |     0 | low      |
