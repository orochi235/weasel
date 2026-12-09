# geom.tessellate: saturation

Repeated blind reviews of the area `geom.tessellate` (11 files, 1412 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.2%). The next defect should cost about $0.30. `skulkr scour report geom.tessellate` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.1 |
|   2 | codex  |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.22 |    $0.13 |     0.2 |
|   3 | codex  |       10 |   8 |       11 |   9 |   2 |       24.5 |   13.5 |    56.6% | $0.48 |    $0.08 |     2.1 |
|   4 | codex  |       10 |   4 |       15 |   9 |   4 |       22.6 |    7.6 |    30.2% | $0.53 |    $0.09 |     3.0 |
|   5 | codex  |       11 |   1 |       16 |   6 |   4 |       19.6 |    3.6 |    13.2% | $0.53 |    $0.12 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       19.6 |    3.6 |    13.2% |       – |
| all sources | Chao2     |         5 |       16 |        5.0 |    3.6 |    13.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                   | where                                                                                                              | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Trim snaps a correctly computed cut to the next vertex because its Float32 tolerance scales with world coordinates, so a translated polyline loses a real visible span                   | packages/geom/src/tessellate/trim.ts:50                                                                            |     1 |     4 | medium   |
| D2  | A contact/weld tolerance scaled by absolute coordinate magnitude collapses a thin translated polygon's extent, so it produces zero fill triangles                                        | packages/geom/src/tessellate/crossings.ts:167                                                                      |     1 |     4 | medium   |
| D3  | A path opening with a curve gives interior samples equal anchor IDs, so the curve-position mapper treats them as boundaries and maps positions on the first curve to a short subdivision | packages/geom/src/tessellate/polyline.ts (extractPolygon); packages/geom/src/tessellate/atCurve.ts (anchorIndices) |     2 |     2 | low      |
| D4  | Rebuilding a crossing copies one edge's anchor colors onto the other edge                                                                                                                | packages/geom/src/tessellate/crossings.ts:134 (cutAtCrossings)                                                     |     3 |     3 | medium   |
| D5  | A crossing shared by many cuts makes nonzero fill take quadratic time in the number of cuts                                                                                              | packages/geom/src/tessellate/crossings.ts:187 (weld)                                                               |     3 |     1 | medium   |
| D6  | Curve placement translates endpoints but leaves Bézier control points behind, distorting the placed curve                                                                                | packages/geom/src/tessellate/atCurve.ts:34 (polylineAtCurve)                                                       |     3 |     3 | medium   |
| D7  | Curve placement ignores a curved closing segment when the flattening has one point                                                                                                       | packages/geom/src/tessellate/atCurve.ts:28 (polylineAtCurve)                                                       |     3 |     3 | medium   |
| D8  | Repeated close commands can drop several authored anchors                                                                                                                                | packages/geom/src/tessellate/polyline.ts:129 (createContourBuilder.close)                                          |     3 |     1 | low      |
| D9  | Trim drops positive-length runs shorter than its fixed epsilon                                                                                                                           | packages/geom/src/tessellate/trim.ts:95 (trimPolyline)                                                             |     3 |     1 | low      |
| D10 | Importing the public polyline exports loads the optional triangulation dependency, so the import fails when it is absent                                                                 | packages/geom/src/tessellate/index.ts:8 (tessellate re-export)                                                     |     3 |     3 | medium   |
| D11 | The sweep misses proper intersections that lie near a long edge's endpoint                                                                                                               | packages/geom/src/tessellate/sweep.ts:68 (crossingParams)                                                          |     3 |     2 | low      |
| D12 | Cutting a shared edge at another contour's corner gives the cut the corner's anchor instead of the edge's own                                                                            | packages/geom/src/tessellate/crossings.ts:207 (cutAt)                                                              |     4 |     2 | medium   |
| D13 | Collinear contacts get past the even-odd resolver's work limit, so its cost is no longer capped                                                                                          | packages/geom/src/tessellate/crossings.ts:84 (resolve)                                                             |     4 |     2 | medium   |
| D14 | A marker inset at one end of a trimmed polyline can remove the other endpoint, which the trim never touched                                                                              | packages/geom/src/tessellate/trim.ts:102 (trimPolyline)                                                            |     4 |     1 | medium   |
| D15 | The contact sweep does quadratic work when disjoint contours are stacked vertically                                                                                                      | packages/geom/src/tessellate/evenOdd.ts:78 (anyContact)                                                            |     4 |     1 | medium   |
| D16 | A contour made only of a move command changes the interpolated colors of a nonzero fill                                                                                                  | packages/geom/src/tessellate/tessellate.ts:195 (tessellateNonzero)                                                 |     5 |     1 | medium   |
