# geom.booleans.crossings: saturation

Repeated blind reviews of the area `geom.booleans.crossings` (22 files, 2084 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D34 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr ledger report geom.booleans.crossings` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.3 |
|   2 | codex  |       11 |  10 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.45 |    $0.06 |     2.1 |
|   3 | codex  |       13 |   5 |       17 |   9 |   8 |       20.4 |    3.4 |    19.1% | $0.47 |    $0.07 |     5.2 |
|   4 | codex  |       14 |   5 |       22 |  12 |   3 |       40.0 |   18.0 |    26.4% | $0.51 |    $0.08 |     3.4 |
|   5 | codex  |       12 |   1 |       23 |  10 |   5 |       31.0 |    8.0 |    15.7% | $0.51 |    $0.09 |     2.3 |
|   6 | codex  |        4 |   4 |       27 |  14 |   5 |       43.3 |   16.3 |    22.3% | $0.37 |    $0.09 |     1.8 |
|   7 | codex  |        5 |   2 |       29 |  13 |   8 |       38.1 |    9.1 |    18.0% | $0.40 |    $0.10 |     2.1 |
|   8 | codex  |        5 |   2 |       31 |  14 |   7 |       43.3 |   12.3 |    18.8% | $0.37 |    $0.11 |     1.9 |
|   9 | codex  |        6 |   2 |       33 |  14 |   9 |       42.7 |    9.7 |    17.0% | $0.40 |    $0.11 |     2.2 |
|  10 | codex  |        5 |   0 |       33 |  13 |   8 |       42.5 |    9.5 |    15.0% | $0.36 |    $0.12 |     1.6 |
|  11 | codex  |        5 |   5 |       38 |  18 |   8 |       56.4 |   18.4 |    20.4% | $0.55 |    $0.12 |     3.3 |
|  12 | codex  |        7 |   3 |       41 |  17 |  12 |       52.0 |   11.0 |    17.1% | $0.51 |    $0.13 |     3.3 |
|  13 | codex  |        5 |   2 |       43 |  18 |  11 |       56.6 |   13.6 |    17.6% | $0.54 |    $0.13 |     3.9 |
|  14 | codex  |        4 |   1 |       44 |  18 |  12 |       56.5 |   12.5 |    16.8% | $0.47 |    $0.14 |     2.8 |
|  15 | codex  |        7 |   3 |       47 |  20 |  12 |       62.6 |   15.6 |    17.7% | $0.50 |    $0.14 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       18.9 |    4.9 |    19.4% |       – |
| all sources | Chao2     |        16 |       47 |       15.0 |   13.0 |    16.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                                          | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | pathMerge groups NaN keys together via Map despite documenting === key equality, uniting inputs that should stay separate | packages/geom/src/booleans/ops.ts:210 (pathMerge)                              |     2 |     3 | low      |
| D2  | Snipping loses an explicit openFill 'none', so cut pieces and rebuilt uncut subpaths can gain a fill                      | packages/geom/src/booleans/splitBySegment.ts:182                               |     1 |     1 | medium   |
| D3  | A loop that closes at an intermediate cut vertex is not detected                                                          | packages/geom/src/booleans/cutPolyline.ts:56 (splitLoops)                      |     2 |     4 | medium   |
| D4  | A thin triangle that has been translated can vanish during junction insertion                                             | packages/geom/src/booleans/meshJunctions.ts:88 (junctionRings)                 |     2 |     2 | medium   |
| D5  | Arrangement winding wraps around to zero after 65,536 coincident passes                                                   | packages/geom/src/booleans/faceCycles.ts:89 (cycleWindings)                    |     2 |     4 | low      |
| D6  | A crossing at a cut joint drops repeated visits by the target path                                                        | packages/geom/src/booleans/cutCrossings.ts:100 (jointCrossings)                |     2 |     4 | medium   |
| D7  | A cut that doubles back at a stroke produces a snip on mere contact                                                       | packages/geom/src/booleans/cutCrossings.ts:143 (jointSide)                     |     2 |     1 | medium   |
| D8  | Repeated cut passes at the same stroke station duplicate closed runs                                                      | packages/geom/src/booleans/splitBySegment.ts:196 (snipStations)                |     2 |     2 | medium   |
| D9  | An interior stroke crossing is discarded when it revisits an endpoint                                                     | packages/geom/src/booleans/splitBySegment.ts:197 (snipStations)                |     2 |     4 | medium   |
| D10 | Knife chords that cross at a polyline vertex are traced together instead of separately                                    | packages/geom/src/booleans/cutPolyline.ts:166 (polylinesCross)                 |     2 |     4 | medium   |
| D11 | Splitting a curved region can fill a hole that lies close to its rim                                                      | packages/geom/src/booleans/cutRegions.ts:17 (assembleRegions)                  |     2 |     4 | medium   |
| D12 | An empty face arrangement skips the documented tolerance validation                                                       | packages/geom/src/booleans/ops.ts:145 (pathFaceArrangement)                    |     2 |     4 | low      |
| D13 | A cut joint can hide a crossing when a second crossing falls within the probe step                                        | packages/geom/src/booleans/cutCrossings.ts:107 (jointCrossings)                |     3 |     2 | medium   |
| D14 | A knife chord from a hole back to the same hole produces a filled hole                                                    | packages/geom/src/booleans/splitBySegment.ts:128 (knife)                       |     3 |     1 | medium   |
| D15 | A translated mesh can join triangles across a genuine gap                                                                 | packages/geom/src/booleans/meshJunctions.ts:71 (junctionRings)                 |     3 |     1 | medium   |
| D16 | Mesh winding orientation is lost to cancellation at large offsets                                                         | packages/geom/src/booleans/meshOutline.ts:53 (meshEdgeCounts)                  |     3 |     1 | low      |
| D17 | curveMerge combines NaN paint keys despite documenting strict equality                                                    | packages/geom/src/booleans/curvePieces.ts:37 (curveMerge)                      |     3 |     1 | low      |
| D18 | A long mesh contour can exceed the engine's function-argument limit                                                       | packages/geom/src/booleans/meshOutline.ts:110 (bridge)                         |     4 |     1 | low      |
| D19 | A cut that retraces itself emits duplicate copies of an opened contour                                                    | packages/geom/src/booleans/cutLoops.ts:60 (arcBetween)                         |     4 |     2 | medium   |
| D20 | Two identical triangles with opposite index orders cancel each other out                                                  | packages/geom/src/booleans/meshOutline.ts:115 (ringArea)                       |     4 |     2 | medium   |
| D21 | Rebuilding an endpoint can create a mesh crossing that is not there                                                       | packages/geom/src/booleans/edgeCrossings.ts:74 (crossingsOf)                   |     4 |     1 | low      |
| D22 | Trim returns a visible piece for a zero-width rectangle                                                                   | packages/geom/src/booleans/ops.ts:196 (pathTrim)                               |     4 |     1 | low      |
| D23 | A mesh vertex that no triangle uses is still inserted as a junction and moves a triangle's boundary                       | packages/geom/src/booleans/meshJunctions.ts:71 (junctionRings)                 |     5 |     1 | medium   |
| D24 | Partial backtracking leaves overlapping segments in the cut spine                                                         | packages/geom/src/booleans/cutPolyline.ts:75 (firstReturn)                     |     6 |     5 | medium   |
| D25 | A chord can cut through an interior loop at sampled vertices without suppressing the loop                                 | packages/geom/src/booleans/cutPolyline.ts:154 (interiorLoops)                  |     6 |     5 | medium   |
| D26 | Curve-preserving merge calls the key function for wholly hidden inputs                                                    | packages/geom/src/booleans/curvePieces.ts:42 (curveMerge)                      |     6 |     2 | low      |
| D27 | Knife misses a chord that leaves an outline after following it around a corner                                            | packages/geom/src/booleans/cutCrossings.ts:118 (jointCrossings)                |     6 |     2 | medium   |
| D28 | A probe across a contour segment join can skip a nearby crossing                                                          | packages/geom/src/booleans/cutCrossings.ts:179 (probe)                         |     7 |     3 | medium   |
| D29 | A later boundary graze suppresses a strictly interior knife loop                                                          | packages/geom/src/booleans/cutPolyline.ts:149 (interiorLoops)                  |     7 |     2 | medium   |
| D30 | Scissors miss a crossing that lies on the extension of a cut segment at a bend                                            | packages/geom/src/booleans/cutCrossings.ts:147 (jointSide)                     |     8 |     1 | medium   |
| D31 | Mesh union bends a triangle toward a nearby disconnected triangle                                                         | packages/geom/src/booleans/meshJunctions.ts:77 (junctionRings)                 |     8 |     3 | medium   |
| D32 | Drawing the same knife loop twice returns overlapping pieces                                                              | packages/geom/src/booleans/cutPolyline.ts:154 (interiorLoops)                  |     9 |     1 | medium   |
| D33 | A single self-crossing nonzero contour bypasses fill resolution                                                           | packages/geom/src/booleans/ringFill.ts:66 (resolveRingFill)                    |     9 |     1 | medium   |
| D34 | Knife assigns the original outside boundary to a loop that shares its edge                                                | packages/geom/src/booleans/cutPolyline.ts:205 (cutOutLoops)                    |    11 |     5 | medium   |
| D35 | Knife assigns a hole touching the chord to the piece on the opposite side                                                 | packages/geom/src/booleans/cutRegions.ts:13 (assembleRegions)                  |    11 |     2 | medium   |
| D36 | Snipping at multiple crossings can lose a cut after an earlier split                                                      | packages/geom/src/booleans/snipAtCrossings.ts:43 (snipPathsAtCrossingsTracked) |    11 |     1 | medium   |
| D37 | Scissors miss a cubic crossing with a stationary normal component                                                         | packages/geom/src/booleans/cutCrossings.ts:225 (localSign)                     |    11 |     3 | low      |
| D38 | Mesh union closes a real gap between parallel triangle edges                                                              | packages/geom/src/booleans/meshJunctions.ts:125 (junctionRings)                |    11 |     5 | medium   |
| D39 | Multi-path scissors cuts a concurrent crossing twice and produces a tiny extra piece                                      | packages/geom/src/booleans/snipAtCrossings.ts:41 (snipPathsAtCrossingsTracked) |    12 |     2 | medium   |
| D40 | An interior knife loop is dropped if the same gesture also makes a long slit                                              | packages/geom/src/booleans/splitBySegment.ts:84 (splitPathByPolyline)          |    12 |     2 | medium   |
| D41 | A knife loop that returns to its entry point duplicates the original region                                               | packages/geom/src/booleans/splitBySegment.ts:113 (knife)                       |    12 |     2 | medium   |
| D42 | Cut at Crossings places the two paths' cuts several units apart at a shallow intersection                                 | packages/geom/src/booleans/snipAtCrossings.ts:38 (snipPathsAtCrossingsTracked) |    13 |     1 | medium   |
| D43 | A large arrangement of disjoint inputs allocates quadratic winding storage                                                | packages/geom/src/booleans/faceCycles.ts:89 (cycleWindings)                    |    13 |     1 | medium   |
| D44 | Snipping duplicated (coincident) cubic paths cuts them at an invented crossing                                            | packages/geom/src/booleans/snipAtCrossings.ts:38 (snipPathsAtCrossingsTracked) |    14 |     1 | medium   |
| D45 | A knife chord that touches the outline can return disconnected regions as one piece                                       | packages/geom/src/booleans/splitBySegment.ts:109 (knife)                       |    15 |     1 | medium   |
| D46 | Ring union can return a single self-touching ring for two components that touch at a point                                | packages/geom/src/booleans/ringsToPath.ts:25 (ringsToPath)                     |    15 |     1 | low      |
| D47 | A distant contour can cause the knife to discard a valid corner piece                                                     | packages/geom/src/booleans/splitBySegment.ts:134 (knife)                       |    15 |     1 | low      |
