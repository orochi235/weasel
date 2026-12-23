# geom.tessellate: saturation

Repeated blind reviews of the area `geom.tessellate` (12 files, 1412 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D18 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report geom.tessellate` rewrites this file from the ledger.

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
|   6 | codex  |        5 |   5 |       21 |  11 |   4 |       33.6 |   12.6 |    24.6% | $0.35 |    $0.11 |     1.5 |
|   7 | codex  |        7 |   4 |       25 |  12 |   7 |       33.8 |    8.8 |    21.8% | $0.44 |    $0.11 |     2.4 |
|   8 | codex  |        4 |   0 |       25 |  10 |   7 |       31.3 |    6.3 |    16.7% | $0.32 |    $0.12 |     1.3 |
|   9 | codex  |        5 |   2 |       27 |  12 |   6 |       37.7 |   10.7 |    19.4% | $0.36 |    $0.13 |     1.7 |
|  10 | codex  |        4 |   2 |       29 |  14 |   6 |       43.7 |   14.7 |    21.7% | $0.35 |    $0.13 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       25.8 |   12.8 |    28.4% |       – |
| all sources | Chao2     |        10 |       29 |       10.0 |   14.7 |    21.7% |       – |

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
| D17 | Rebuilt fill boundaries use the wrong anchor colors at intersections                                                                                                                     | packages/geom/src/tessellate/crossings.ts:312 (chainLoops)                                                         |     6 |     4 | medium   |
| D18 | A single touching pair sends the entire nonzero compound path through quadratic boundary classification                                                                                  | packages/geom/src/tessellate/crossings.ts:52 (nonzeroContours)                                                     |     6 |     5 | medium   |
| D19 | Corner expansion can translate a fill when it creates an origin                                                                                                                          | packages/geom/src/tessellate/tessellate.ts:31 (tessellate)                                                         |     6 |     2 | medium   |
| D20 | Curve placement can switch to an earlier segment when flattening drops a closing loop                                                                                                    | packages/geom/src/tessellate/atCurve.ts:29 (polylineAtCurve)                                                       |     6 |     2 | medium   |
| D21 | The stencil flag contract omits fallback when a boundary cannot be closed                                                                                                                | packages/geom/src/tessellate/mesh.ts:6 (Mesh.requiresStencil)                                                      |     6 |     1 | low      |
| D22 | Extracted polylines lose the placement of a rebased polygon                                                                                                                              | packages/geom/src/tessellate/polyline.ts:58 (extractPolylines)                                                     |     7 |     1 | medium   |
| D23 | Trimming can discard an exactly representable visible window on a long run                                                                                                               | packages/geom/src/tessellate/trim.ts:102 (trimPolyline)                                                            |     7 |     4 | low      |
| D24 | Corner expansion changes the anchor index space of public tessellation results                                                                                                           | packages/geom/src/tessellate/tessellate.ts:31 (tessellate)                                                         |     7 |     1 | medium   |
| D25 | Curve lookup interprets unannotated subdivision vertices as segment ends                                                                                                                 | packages/geom/src/tessellate/atCurve.ts:60 (anchorIndices)                                                         |     7 |     1 | low      |
| D26 | Boundary resolution can erase a thin contour when a distant contour is added, because the contact tolerance grows with the whole path                                                    | packages/geom/src/tessellate/crossings.ts:168 (contactTolerance)                                                   |     9 |     1 | medium   |
| D27 | A flattened reversal can erase a nonempty curve trim                                                                                                                                     | packages/geom/src/tessellate/polyline.ts:184 (extractPolygon)                                                      |     9 |     1 | low      |
| D28 | Nonzero resolution scales with the square of the input even when coincident contours add no cuts                                                                                         | packages/geom/src/tessellate/crossings.ts:157 (cutAtContacts)                                                      |    10 |     1 | low      |
| D29 | Dropping a repeated closing point can erase a real Bézier from the exact length table                                                                                                    | packages/geom/src/tessellate/polyline.ts:235 (dropDuplicateClosingPoint)                                           |    10 |     1 | medium   |
