# geom.along: saturation

Repeated blind reviews of the area `geom.along` (19 files, 2388 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.40. `skulkr scour report geom.along` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.48 |    $0.07 |     2.0 |
|   3 | codex  |        8 |   4 |       15 |  11 |   4 |       25.1 |   10.1 |    42.5% | $0.43 |    $0.08 |     1.4 |
|   4 | codex  |       10 |   1 |       16 |   5 |   9 |       17.0 |    1.0 |     7.8% | $0.48 |    $0.10 |     1.6 |
|   5 | codex  |        8 |   8 |       24 |  13 |   9 |       31.5 |    7.5 |    26.1% | $0.43 |    $0.09 |     2.3 |
|   6 | codex  |        6 |   3 |       27 |  14 |  10 |       35.2 |    8.2 |    25.3% | $0.40 |    $0.09 |     1.9 |
|   7 | codex  |        4 |   1 |       28 |  13 |  11 |       34.6 |    6.6 |    21.6% | $0.36 |    $0.10 |     1.4 |
|   8 | codex  |        7 |   0 |       28 |   9 |  13 |       30.7 |    2.7 |    11.8% | $0.42 |    $0.12 |     1.8 |
|   9 | codex  |        5 |   1 |       29 |  10 |  11 |       33.0 |    4.0 |    13.3% | $0.42 |    $0.13 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       18.8 |    4.8 |    16.0% |       – |
| all sources | Chao2     |        10 |       31 |        9.0 |    5.9 |    16.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                                 | where                                                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Inverting a finite uniform scale like 1e200 returns a zero linear matrix: the determinant overflows, its reciprocal is zero, and the conditioning check passes on the zero candidate                                   | packages/geom/src/affine.ts:54                                                             |     – |     0 | low      |
| D2  | Affine fit returns null for distinct points after a large common translation because the spread check scales with the squared absolute centroid                                                                        | packages/geom/src/affineFit.ts:27                                                          |     – |     0 | medium   |
| D3  | Ray-box entry distance overflows in the bound-minus-origin subtraction for large opposite-sign finite values, so intersectRayAabb returns infinity or misses and a bounded BVH raycast can discard the intersected box | packages/geom/src/3d/ray3.ts (intersectRayAabb); packages/geom/src/bvh/bvhQuery.ts (entry) |     1 |     1 | low      |
| D4  | Rectangles with zero area can pass the interior overlap test                                                                                                                                                           | packages/geom/src/box.ts:76 (rectsOverlap)                                                 |     2 |     3 | medium   |
| D5  | Positive angle wrapping discards already normalized small angles                                                                                                                                                       | packages/geom/src/angle.ts:37 (wrapPositive)                                               |     2 |     2 | low      |
| D6  | A documented zero-distance ray hit can give a NaN point                                                                                                                                                                | packages/geom/src/3d/ray3.ts:99 (pointOnRay)                                               |     2 |     2 | low      |
| D7  | Affine fitting substitutes a similarity for long, thin noncollinear geometry                                                                                                                                           | packages/geom/src/affineFit.ts:33 (fitAffine)                                              |     2 |     2 | low      |
| D8  | The length table throws on a large single run of otherwise valid points                                                                                                                                                | packages/geom/src/along/lengthTable.ts:257 (anchorBreakpoints)                             |     2 |     3 | medium   |
| D9  | A table reads changed curve controls against the original lengths                                                                                                                                                      | packages/geom/src/along/lengthTable.ts:99 (segmentArc)                                     |     2 |     2 | medium   |
| D10 | A structurally valid length table passes type checking and throws on query                                                                                                                                             | packages/geom/src/along/lengthTable.ts:112 (tableInternals)                                |     2 |     1 | low      |
| D11 | BVH raycasts treat missing direction components as infinite                                                                                                                                                            | packages/geom/src/bvh/bvhQuery.ts:160 (entry)                                              |     2 |     2 | low      |
| D12 | Rect mapping reports a transform when a collapsed source cannot cover the destination                                                                                                                                  | packages/geom/src/affine.ts:80 (rectToRect)                                                |     2 |     1 | medium   |
| D13 | A closed run with an explicit returning anchor counts the closing edge twice in segment fractions                                                                                                                      | packages/geom/src/along/lengthTable.ts:248 (anchorBreakpoints)                             |     2 |     1 | medium   |
| D14 | The 3D point query accepts 2D tables and silently drops the z geometry                                                                                                                                                 | packages/geom/src/3d/along3.ts:13 (pointAtLength)                                          |     3 |     2 | low      |
| D15 | A drawing command after close can overwrite the preceding closing-edge station                                                                                                                                         | packages/geom/src/along/lengthTable.ts:249 (anchorBreakpoints)                             |     3 |     3 | medium   |
| D16 | A short closed Bézier loop can disappear from the path length table                                                                                                                                                    | packages/geom/src/along/pathTable.ts:55 (anchorRun)                                        |     3 |     2 | medium   |
| D17 | An initial stationary subpath masks the start of the first drawn segment                                                                                                                                               | packages/geom/src/along/positions.ts:17 (pointAtLength)                                    |     3 |     2 | medium   |
| D18 | Scale-about-pivot instructions move the pivot instead of keeping it fixed                                                                                                                                              | packages/geom/src/affine.ts:26 (scale)                                                     |     4 |     1 | low      |
| D19 | A dropped straight closing endpoint produces a NaN anchor length                                                                                                                                                       | packages/geom/src/along/lengthTable.ts:290 (expandedBreaks)                                |     5 |     5 | medium   |
| D20 | The closing-edge fraction can jump past a pen lift                                                                                                                                                                     | packages/geom/src/along/lengthTable.ts:191 (lengthAtSegmentFraction)                       |     5 |     2 | medium   |
| D21 | Automatic anchor numbering can collapse an entire run after explicit anchors                                                                                                                                           | packages/geom/src/along/lengthTable.ts:248 (anchorBreakpoints)                             |     5 |     2 | medium   |
| D22 | A small returning curve disappears from the exact length table                                                                                                                                                         | packages/geom/src/along/pathTable.ts:44 (anchorRun)                                        |     5 |     3 | medium   |
| D23 | Identity widens a partially unbounded AABB on its finite axes                                                                                                                                                          | packages/geom/src/3d/ray3.ts:68 (transformAabb)                                            |     5 |     3 | medium   |
| D24 | At a cubic cusp the tangent can come from the far endpoint                                                                                                                                                             | packages/geom/src/along/positions.ts:49 (pointOnSegment)                                   |     5 |     3 | medium   |
| D25 | Adding a move-only subpath replaces the point at zero length                                                                                                                                                           | packages/geom/src/along/positions.ts:25 (pointAtLength)                                    |     5 |     1 | low      |
| D26 | Editing an exposed length-table run leaves its cumulative lengths stale                                                                                                                                                | packages/geom/src/along/lengthTable.ts:37 (LengthTable)                                    |     5 |     4 | medium   |
| D27 | A curved segment can miss its exact endpoint when sampled at the table's endpoint station                                                                                                                              | packages/geom/src/along/positions.ts:62 (arcParam)                                         |     6 |     1 | low      |
| D28 | Translating dense affine-fit samples can make distinct points count as coincident                                                                                                                                      | packages/geom/src/affineFit.ts:29 (fitAffine)                                              |     6 |     1 | low      |
| D29 | A conservative half-space query can discard a box lying exactly on its plane                                                                                                                                           | packages/geom/src/bvh/bvhQuery.ts:120 (notOutside)                                         |     6 |     1 | low      |
| D30 | An explicit return to the start followed by a closed Bézier loop loses the loop from the path length table                                                                                                             | packages/geom/src/along/pathTable.ts:55 (anchorRun)                                        |     7 |     2 | medium   |
| D31 | Curve spans can end short of a segment boundary                                                                                                                                                                        | packages/geom/src/along/curvePosition.ts:76 (paramAt)                                      |     9 |     1 | low      |
