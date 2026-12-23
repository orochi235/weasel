# geom.booleans.curves: saturation

Repeated blind reviews of the area `geom.booleans.curves` (12 files, 2071 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.26. `skulkr scour report geom.booleans.curves` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.44 |    $0.10 |     1.3 |
|   3 | codex  |        6 |   0 |        7 |   1 |   6 |        7.1 |    0.1 |     1.1% | $0.40 |    $0.15 |     1.1 |
|   4 | codex  |        6 |   1 |        8 |   1 |   3 |        8.1 |    0.1 |     1.8% | $0.42 |    $0.19 |     1.1 |
|   5 | codex  |        5 |   2 |       10 |   2 |   3 |       10.5 |    0.5 |     4.8% | $0.41 |    $0.19 |     1.6 |
|   6 | codex  |        5 |   1 |       11 |   3 |   1 |       12.3 |    1.3 |     9.1% | $0.36 |    $0.21 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        7 |        8.3 |    1.3 |    16.0% |       – |
| all sources | Chao2     |         7 |       12 |        6.0 |    2.6 |    12.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                | where                                                               | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | Polygon adapter adds the local origin to coordinates before clipping, collapsing small geometry at large origins into degenerate rings                                                | packages/geom/src/booleans/adapter.ts:66 (pathToMultiPolygon)       |     – |     0 | low      |
| D2  | Merging coincident closed curve edges compares only start vertex ids, so an oppositely traversed loop gets the same sign as a forward one and the curve-preserving result can be lost | packages/geom/src/booleans/curveOverlap.ts (mergeCoincident)        |     1 |     2 | low      |
| D3  | MultiPolygon holes disappear when their rings have the same winding as the shell                                                                                                      | packages/geom/src/booleans/adapter.ts:277 (multiPolygonToPathAbout) |     2 |     3 | medium   |
| D4  | A cut can erase thin regions of a compound path                                                                                                                                       | packages/geom/src/booleans/contours.ts:164 (orientBoundaries)       |     2 |     5 | medium   |
| D5  | Flattened booleans start an implicit subpath at the wrong point                                                                                                                       | packages/geom/src/booleans/adapter.ts:75 (pathToMultiPolygonAbout)  |     2 |     3 | medium   |
| D6  | Curve-preserving union can silently drop a small closed component                                                                                                                     | packages/geom/src/booleans/curveEdges.ts:196 (cutEdges)             |     2 |     4 | medium   |
| D7  | Default face flattening can erase a closed cubic before tracing                                                                                                                       | packages/geom/src/booleans/curveFaces.ts:74 (flatten)               |     2 |     3 | medium   |
| D8  | Translating a ring can make coverage collapse its width                                                                                                                               | packages/geom/src/booleans/coverageBoundary.ts:93 (boundaryOf)      |     2 |     3 | medium   |
| D9  | Face arrangement filters out intact faces based on distance to other inputs                                                                                                           | packages/geom/src/booleans/curveFaces.ts:249 (contourFaces)         |     4 |     3 | medium   |
| D10 | Converting a multipolygon whose polygons overlap to a path can erase the overlapping area                                                                                             | packages/geom/src/booleans/adapter.ts:298 (multiPolygonToPathAbout) |     5 |     1 | medium   |
| D11 | A cubic that crosses at a stationary point is mistaken for a touch by the snip tool, so the crossing is missed                                                                        | packages/geom/src/booleans/contourSegments.ts:127 (signChanges)     |     5 |     1 | low      |
| D12 | Nearby parallel edges are merged across an empty gap                                                                                                                                  | packages/geom/src/booleans/curveOverlap.ts:42 (sharedStretch)       |     6 |     1 | medium   |
