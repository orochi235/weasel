# geom.paths.contours: saturation

Repeated blind reviews of the area `geom.paths.contours` (13 files, 1435 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (8.3%). The next defect should cost about $0.20. `skulkr scour report geom.paths.contours` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       23 |       24.7 |    1.7 |     6.9% |       – |
| claude      | Chao2     |         4 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        10 |       23 |        5.0 |    1.8 |     8.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                                                                                      | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Bending along a disconnected spine can draw a curve across the gap between its subpaths.            | packages/geom/src/paths/bendAlongPath.ts (bendAlongPath, appendBent); packages/geom/src/paths/pathMeasure.ts (measurePath) |     1 |     1 | medium   |
| D2  | Bending can erase a spine feature that falls between samples.                                       | packages/geom/src/paths/bendAlongPath.ts:100 (appendBent)                                                                  |     2 |     2 | medium   |
| D3  | Contours discarded by the bend still affect its stretch and baseline.                               | packages/geom/src/paths/bendAlongPath.ts:52 (bendAlongPath)                                                                |     2 |     2 | medium   |
| D4  | Changing the builder's storage origin moves an implicit first anchor.                               | packages/geom/src/paths/builder.ts:74 (setOrigin)                                                                          |     2 |     4 | medium   |
| D5  | Bounds of a signed-size rectangle can return inverted extents.                                      | packages/geom/src/paths/bounds.ts:17 (drawnBoundsOf)                                                                       |     2 |     4 | medium   |
| D6  | A thin hole can be classified as filled on both sides and grown in the wrong direction.             | packages/geom/src/paths/contourSides.ts:61 (outsideSide)                                                                   |     2 |     4 | medium   |
| D7  | Corner restoration replaces a straight bevel with a round corner when their cut endpoints coincide. | packages/geom/src/paths/cornerRestore.ts:120 (findRun)                                                                     |     2 |     4 | medium   |
| D8  | Restoring a corner can silently delete a corner spec already present on the result.                 | packages/geom/src/paths/cornerRestore.ts:160 (foldContour)                                                                 |     2 |     1 | medium   |
| D9  | A successful fold on one contour can hide a failed fold of the same trace on another contour.       | packages/geom/src/paths/cornerRestore.ts:218 (failedTraces)                                                                |     2 |     1 | medium   |
| D10 | Offset corner traces treat unfilled open outlines as concave.                                       | packages/geom/src/paths/cornerOffset.ts:43 (offsetCornerTraces)                                                            |     2 |     3 | medium   |
| D11 | A corner probe can cross the opposite edge of a shallow convex wedge.                               | packages/geom/src/paths/cornerOffset.ts:42 (offsetCornerTraces)                                                            |     2 |     2 | medium   |
| D12 | An implicit start in one contour disables corner rendering throughout the path.                     | packages/geom/src/paths/cornerSegments.ts:59 (decodeContours)                                                              |     2 |     2 | medium   |
| D13 | Duplicate points at a run endpoint erase its heading.                                               | packages/geom/src/paths/arcRun.ts:107 (locate)                                                                             |     2 |     4 | medium   |
| D14 | Explicitly setting the builder's origin to zero leaves automatic origin selection active.           | packages/geom/src/paths/builder.ts:82 (setOrigin)                                                                          |     2 |     2 | low      |
| D15 | Adjacent intact corners compete for their shared cut endpoint during restoration.                   | packages/geom/src/paths/cornerRestore.ts:251 (restoreCorners)                                                              |     2 |     4 | medium   |
| D16 | Zigzag sampling uses the backward tangent at some cubic reversals.                                  | packages/geom/src/paths/cornerSegments.ts:151 (tangentAt)                                                                  |     2 |     2 | low      |
| D17 | An isolated move enlarges the bounds of drawn geometry.                                             | packages/geom/src/paths/bounds.ts:36 (drawnBoundsOf)                                                                       |     3 |     1 | medium   |
| D18 | The predicted bevel moves less than the offset distance.                                            | packages/geom/src/paths/cornerOffset.ts:45 (offsetCornerTraces)                                                            |     3 |     2 | medium   |
| D19 | One unextendable edge prevents restoration of an unrelated intact corner.                           | packages/geom/src/paths/cornerRestore.ts:259 (restoreCorners)                                                              |     3 |     3 | medium   |
| D20 | A retained spine corner can push the bent curve outside the requested tolerance.                    | packages/geom/src/paths/bendAlongPath.ts:81 (stationOff), packages/geom/src/paths/bendAlongPath.ts:102 (appendBent)        |     4 |     2 | medium   |
| D21 | Building a partial path freezes the automatically selected origin for geometry added later.         | packages/geom/src/paths/builder.ts:159 (build)                                                                             |     4 |     1 | low      |
| D22 | Probing a covered edge can fail to identify the outside of a partially overlapping contour.         | packages/geom/src/paths/contourSides.ts:55 (outsideSide)                                                                   |     4 |     1 | medium   |
| D23 | Sampling at a cusp can return a direction perpendicular to the curve.                               | packages/geom/src/paths/cornerSegments.ts:151 (tangentAt)                                                                  |     4 |     2 | low      |
