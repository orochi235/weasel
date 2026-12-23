# geom.paths.contours: saturation

Repeated blind reviews of the area `geom.paths.contours` (15 files, 1435 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D45 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.36. `skulkr scour report geom.paths.contours` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.02 |    $0.02 |     0.1 |
|   2 | codex  |       15 |  15 |       16 |  16 |   0 |       76.0 |   60.0 |    88.2% | $0.38 |    $0.02 |     2.8 |
|   3 | codex  |       15 |   3 |       19 |   8 |  11 |       20.9 |    1.9 |    11.2% | $0.30 |    $0.04 |     2.6 |
|   4 | codex  |       14 |   4 |       23 |   9 |   7 |       27.3 |    4.3 |    13.5% | $0.32 |    $0.04 |     2.4 |
|   5 | codex  |       10 |   0 |       23 |   6 |   9 |       24.6 |    1.6 |     6.3% | $0.25 |    $0.06 |     2.0 |
|   6 | codex  |        9 |   6 |       29 |  11 |   9 |       34.6 |    5.6 |    13.2% | $0.53 |    $0.06 |     2.6 |
|   7 | codex  |        9 |   3 |       32 |  11 |  10 |       37.2 |    5.2 |    11.7% | $0.60 |    $0.07 |     2.7 |
|   8 | codex  |       11 |   6 |       38 |  15 |  10 |       47.8 |    9.8 |    15.2% | $0.58 |    $0.08 |     2.8 |
|   9 | codex  |        3 |   3 |       41 |  18 |  10 |       55.4 |   14.4 |    18.4% | $0.34 |    $0.08 |     1.5 |
|  10 | codex  |        7 |   4 |       45 |  19 |  13 |       57.5 |   12.5 |    17.7% | $0.41 |    $0.08 |     1.9 |
|  11 | codex  |        4 |   1 |       46 |  20 |  10 |       64.2 |   18.2 |    18.7% | $0.38 |    $0.09 |     1.6 |
|  12 | codex  |        5 |   0 |       46 |  18 |  12 |       58.4 |   12.4 |    15.7% | $0.37 |    $0.10 |     1.6 |
|  13 | codex  |        5 |   1 |       47 |  18 |  12 |       59.5 |   12.5 |    15.1% | $0.33 |    $0.10 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       10.8 |    1.8 |     9.4% |       – |
| all sources | Chao2     |        18 |       53 |       13.0 |   13.5 |    15.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Bending along a disconnected spine can draw a curve across the gap between its subpaths.                                           | packages/geom/src/paths/bendAlongPath.ts (bendAlongPath, appendBent); packages/geom/src/paths/pathMeasure.ts (measurePath) |     1 |     1 | medium   |
| D2  | Bending can erase a spine feature that falls between samples.                                                                      | packages/geom/src/paths/bendAlongPath.ts:100 (appendBent)                                                                  |     2 |     3 | medium   |
| D3  | Contours discarded by the bend still affect its stretch and baseline.                                                              | packages/geom/src/paths/bendAlongPath.ts:52 (bendAlongPath)                                                                |     2 |     3 | medium   |
| D4  | Changing the builder's storage origin moves an implicit first anchor.                                                              | packages/geom/src/paths/builder.ts:74 (setOrigin)                                                                          |     2 |     4 | medium   |
| D5  | Bounds of a signed-size rectangle can return inverted extents.                                                                     | packages/geom/src/paths/bounds.ts:17 (drawnBoundsOf)                                                                       |     2 |     4 | medium   |
| D6  | A thin hole can be classified as filled on both sides and grown in the wrong direction.                                            | packages/geom/src/paths/contourSides.ts:61 (outsideSide)                                                                   |     2 |     5 | medium   |
| D7  | Corner restoration replaces a straight bevel with a round corner when their cut endpoints coincide.                                | packages/geom/src/paths/cornerRestore.ts:120 (findRun)                                                                     |     2 |     4 | medium   |
| D8  | Restoring a corner can silently delete a corner spec already present on the result.                                                | packages/geom/src/paths/cornerRestore.ts:160 (foldContour)                                                                 |     2 |     2 | medium   |
| D9  | A successful fold on one contour can hide a failed fold of the same trace on another contour.                                      | packages/geom/src/paths/cornerRestore.ts:218 (failedTraces)                                                                |     2 |     1 | medium   |
| D10 | Offset corner traces treat unfilled open outlines as concave.                                                                      | packages/geom/src/paths/cornerOffset.ts:43 (offsetCornerTraces)                                                            |     2 |     3 | medium   |
| D11 | A corner probe can cross the opposite edge of a shallow convex wedge.                                                              | packages/geom/src/paths/cornerOffset.ts:42 (offsetCornerTraces)                                                            |     2 |     2 | medium   |
| D12 | An implicit start in one contour disables corner rendering throughout the path.                                                    | packages/geom/src/paths/cornerSegments.ts:59 (decodeContours)                                                              |     2 |     2 | medium   |
| D13 | Duplicate points at a run endpoint erase its heading.                                                                              | packages/geom/src/paths/arcRun.ts:107 (locate)                                                                             |     2 |     5 | medium   |
| D14 | Explicitly setting the builder's origin to zero leaves automatic origin selection active.                                          | packages/geom/src/paths/builder.ts:82 (setOrigin)                                                                          |     2 |     2 | low      |
| D15 | Adjacent intact corners compete for their shared cut endpoint during restoration.                                                  | packages/geom/src/paths/cornerRestore.ts:251 (restoreCorners)                                                              |     2 |     4 | medium   |
| D16 | Zigzag sampling uses the backward tangent at some cubic reversals.                                                                 | packages/geom/src/paths/cornerSegments.ts:151 (tangentAt)                                                                  |     2 |     2 | low      |
| D17 | An isolated move enlarges the bounds of drawn geometry.                                                                            | packages/geom/src/paths/bounds.ts:36 (drawnBoundsOf)                                                                       |     3 |     1 | medium   |
| D18 | The predicted bevel moves less than the offset distance.                                                                           | packages/geom/src/paths/cornerOffset.ts:45 (offsetCornerTraces)                                                            |     3 |     2 | medium   |
| D19 | One unextendable edge prevents restoration of an unrelated intact corner.                                                          | packages/geom/src/paths/cornerRestore.ts:259 (restoreCorners)                                                              |     3 |     3 | medium   |
| D20 | A retained spine corner can push the bent curve outside the requested tolerance.                                                   | packages/geom/src/paths/bendAlongPath.ts:81 (stationOff), packages/geom/src/paths/bendAlongPath.ts:102 (appendBent)        |     4 |     4 | medium   |
| D21 | Building a partial path freezes the automatically selected origin for geometry added later.                                        | packages/geom/src/paths/builder.ts:159 (build)                                                                             |     4 |     1 | low      |
| D22 | Probing a covered edge can fail to identify the outside of a partially overlapping contour.                                        | packages/geom/src/paths/contourSides.ts:55 (outsideSide)                                                                   |     4 |     1 | medium   |
| D23 | Sampling at a cusp can return a direction perpendicular to the curve.                                                              | packages/geom/src/paths/cornerSegments.ts:151 (tangentAt)                                                                  |     4 |     2 | low      |
| D24 | A move followed by a close drops the dot's point from the drawn bounds.                                                            | packages/geom/src/paths/bounds.ts:69 (drawnBoundsOf)                                                                       |     6 |     3 | medium   |
| D25 | Rebasing an implicit start shifts every corner spec onto the previous anchor.                                                      | packages/geom/src/paths/builder.ts:78 (setOrigin)                                                                          |     6 |     2 | medium   |
| D26 | An empty open polyline adds a point at the origin.                                                                                 | packages/geom/src/paths/builder.ts:213 (polylineFromPoints)                                                                |     6 |     2 | medium   |
| D27 | A large integer side count can hang polygon and star construction.                                                                 | packages/geom/src/paths/builder.ts:312 (requireCount)                                                                      |     6 |     1 | low      |
| D28 | Corner decoding puts the implicit start of an origin-relative path at (0, 0) instead of at its origin.                             | packages/geom/src/paths/cornerSegments.ts:65 (decodeContours)                                                              |     6 |     3 | medium   |
| D29 | Bending a long segment near one endpoint leaves the grabbed point behind the pointer.                                              | packages/geom/src/paths/bendSegment.ts:37 (bendSegment)                                                                    |     6 |     1 | medium   |
| D30 | Rebasing a path turns a leading close that was ignored into a stroked dot.                                                         | packages/geom/src/paths/builder.ts:181 (rebased)                                                                           |     7 |     1 | low      |
| D31 | A disjoint contour near the probe can reverse which side is taken as filled, so the contour grows the wrong way.                   | packages/geom/src/paths/contourSides.ts:74 (filledSideAt)                                                                  |     7 |     2 | medium   |
| D32 | Corner restoration can redraw a cut that survived with tangents different from the original.                                       | packages/geom/src/paths/cornerRestore.ts:246 (failedPlacements)                                                            |     7 |     1 | medium   |
| D33 | Carrying corners can replace the effective start corner spec with the spec of a dormant twin.                                      | packages/geom/src/paths/cornerCarry.ts:63 (carryCorners)                                                                   |     8 |     1 | medium   |
| D34 | Natural-fit bending wraps the shape around a short closed spine when it should extend the spine in a straight line, as documented. | packages/geom/src/paths/bendAlongPath.ts:51 (bendAlongPath)                                                                |     8 |     1 | low      |
| D35 | A square corner cannot be restored once its collinear cut endpoints have been removed.                                             | packages/geom/src/paths/cornerRestore.ts:117 (findRun)                                                                     |     8 |     1 | medium   |
| D36 | Short nonzero lines lose their tangent, while equivalent cubics keep theirs.                                                       | packages/geom/src/paths/cornerSegments.ts:145 (unit)                                                                       |     8 |     1 | low      |
| D37 | The arriving heading can point backward when an arc-length boundary has been rounded off.                                          | packages/geom/src/paths/arcRun.ts:108 (arcRun)                                                                             |     8 |     1 | medium   |
| D38 | A cut that backtracks along the trace is folded as though it were a single traversal.                                              | packages/geom/src/paths/cornerRestore.ts:113 (liesOnTrace, called by findRun)                                              |     8 |     1 | low      |
| D39 | A non-finite sides count (Infinity) leaves the regular polygon/star vertex loop with no finite stop, allocating without end        | packages/geom/src/paths/builder.ts:254                                                                                     |     – |     0 | medium   |
| D40 | offsetCornerTraces builds its probe wedge without an origin, so traces lose float32 precision far from 0                           | packages/geom/src/paths/cornerOffset.ts:46 (offsetCornerTraces)                                                            |     – |     0 | medium   |
| D41 | offsetCornerTraces resizes from the stored radius rather than the clamped cut the corner actually draws                            | packages/geom/src/paths/cornerOffset.ts:40 (offsetCornerTraces)                                                            |     – |     0 | low      |
| D42 | restoreCorners drops a corner spec stored on a closed contour's twin anchor                                                        | packages/geom/src/paths/cornerRestore.ts:239 (restoreCorners)                                                              |     – |     0 | low      |
| D43 | outsideSide divides by a zero tangent, sending windingOf into a 2^40-deep recursion                                                | packages/geom/src/paths/contourSides.ts:52 (outsideSide)                                                                   |     – |     0 | medium   |
| D44 | boundsOfPaths pulls the union out to (0, 0) whenever the set contains an empty path                                                | packages/geom/src/paths/boundsOfPaths.ts:18 (boundsOfPaths)                                                                |     – |     0 | low      |
| D45 | Bending a shape edge that ends at a spine corner skips the corner join                                                             | packages/geom/src/paths/bendWarp.ts:121 (cutsOf)                                                                           |     9 |     5 | medium   |
| D46 | Two crossings of a spine break inside one sample interval go undetected                                                            | packages/geom/src/paths/bendWarp.ts:116 (cutsOf)                                                                           |     9 |     4 | medium   |
| D47 | Two distant probes can reverse the outside of a narrow contour                                                                     | packages/geom/src/paths/contourSides.ts:95 (filledSideAt)                                                                  |     9 |     5 | medium   |
| D48 | An edge that touches a spine corner and turns back switches sides spuriously                                                       | packages/geom/src/paths/bendWarp.ts:131 (cutsOf)                                                                           |    10 |     2 | medium   |
| D49 | Expanding corners can move a far-away path's bounds back near zero                                                                 | packages/geom/src/paths/bounds.ts:81 (drawnBoundsOf)                                                                       |    10 |     2 | medium   |
| D50 | A drawn dot disappears when its path is bent                                                                                       | packages/geom/src/paths/bendAlongPath.ts:48 (bendAlongPath)                                                                |    10 |     3 | medium   |
| D51 | A corner owned by a repeated closing anchor inherits the opening anchor's attributes                                               | packages/geom/src/paths/cornerSegments.ts:119 (closeContour)                                                               |    10 |     1 | medium   |
| D52 | Bend corner joins misclassify both outside miters and inside crossings                                                             | packages/geom/src/paths/bendWarp.ts:176 (joinPieces)                                                                       |    11 |     1 | medium   |
| D53 | Bending a smooth one-anchor loop makes its seam kink                                                                               | packages/geom/src/paths/bendSegment.ts:46 (bendSegment)                                                                    |    13 |     1 | low      |
