# geom.booleans.crossings: saturation

Repeated blind reviews of the area `geom.booleans.crossings` (20 files, 2084 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.4%). The next defect should cost about $0.23. `skulkr scour report geom.booleans.crossings` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.3 |
|   2 | codex  |       11 |  11 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.45 |    $0.06 |     2.1 |
|   3 | codex  |       13 |   5 |       17 |   9 |   8 |       20.4 |    3.4 |    19.1% | $0.47 |    $0.07 |     5.2 |
|   4 | codex  |       14 |   5 |       22 |  12 |   3 |       40.0 |   18.0 |    26.4% | $0.51 |    $0.08 |     3.4 |
|   5 | codex  |       12 |   1 |       23 |  10 |   5 |       31.0 |    8.0 |    15.7% | $0.51 |    $0.09 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       23 |       28.6 |    5.6 |    13.4% |       – |
| all sources | Chao2     |         6 |       23 |        5.0 |    5.6 |    13.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                           | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------|
| D1  | pathMerge groups NaN keys together via Map despite documenting === key equality, uniting inputs that should stay separate | packages/geom/src/booleans/ops.ts:210 (pathMerge)               |     2 |     3 | low      |
| D2  | Snipping loses an explicit openFill 'none', so cut pieces and rebuilt uncut subpaths can gain a fill                      | packages/geom/src/booleans/splitBySegment.ts:182                |     1 |     1 | medium   |
| D3  | A loop that closes at an intermediate cut vertex is not detected                                                          | packages/geom/src/booleans/cutPolyline.ts:56 (splitLoops)       |     2 |     4 | medium   |
| D4  | A thin triangle that has been translated can vanish during junction insertion                                             | packages/geom/src/booleans/meshJunctions.ts:88 (junctionRings)  |     2 |     2 | medium   |
| D5  | Arrangement winding wraps around to zero after 65,536 coincident passes                                                   | packages/geom/src/booleans/faceCycles.ts:89 (cycleWindings)     |     2 |     4 | low      |
| D6  | A crossing at a cut joint drops repeated visits by the target path                                                        | packages/geom/src/booleans/cutCrossings.ts:100 (jointCrossings) |     2 |     4 | medium   |
| D7  | A cut that doubles back at a stroke produces a snip on mere contact                                                       | packages/geom/src/booleans/cutCrossings.ts:143 (jointSide)      |     2 |     1 | medium   |
| D8  | Repeated cut passes at the same stroke station duplicate closed runs                                                      | packages/geom/src/booleans/splitBySegment.ts:196 (snipStations) |     2 |     2 | medium   |
| D9  | An interior stroke crossing is discarded when it revisits an endpoint                                                     | packages/geom/src/booleans/splitBySegment.ts:197 (snipStations) |     2 |     4 | medium   |
| D10 | Knife chords that cross at a polyline vertex are traced together instead of separately                                    | packages/geom/src/booleans/cutPolyline.ts:166 (polylinesCross)  |     2 |     4 | medium   |
| D11 | Splitting a curved region can fill a hole that lies close to its rim                                                      | packages/geom/src/booleans/cutRegions.ts:17 (assembleRegions)   |     2 |     4 | medium   |
| D12 | An empty face arrangement skips the documented tolerance validation                                                       | packages/geom/src/booleans/ops.ts:145 (pathFaceArrangement)     |     2 |     4 | low      |
| D13 | A cut joint can hide a crossing when a second crossing falls within the probe step                                        | packages/geom/src/booleans/cutCrossings.ts:107 (jointCrossings) |     3 |     2 | medium   |
| D14 | A knife chord from a hole back to the same hole produces a filled hole                                                    | packages/geom/src/booleans/splitBySegment.ts:128 (knife)        |     3 |     1 | medium   |
| D15 | A translated mesh can join triangles across a genuine gap                                                                 | packages/geom/src/booleans/meshJunctions.ts:71 (junctionRings)  |     3 |     1 | medium   |
| D16 | Mesh winding orientation is lost to cancellation at large offsets                                                         | packages/geom/src/booleans/meshOutline.ts:53 (meshEdgeCounts)   |     3 |     1 | low      |
| D17 | curveMerge combines NaN paint keys despite documenting strict equality                                                    | packages/geom/src/booleans/curvePieces.ts:37 (curveMerge)       |     3 |     1 | low      |
| D18 | A long mesh contour can exceed the engine's function-argument limit                                                       | packages/geom/src/booleans/meshOutline.ts:110 (bridge)          |     4 |     1 | low      |
| D19 | A cut that retraces itself emits duplicate copies of an opened contour                                                    | packages/geom/src/booleans/cutLoops.ts:60 (arcBetween)          |     4 |     2 | medium   |
| D20 | Two identical triangles with opposite index orders cancel each other out                                                  | packages/geom/src/booleans/meshOutline.ts:115 (ringArea)        |     4 |     2 | medium   |
| D21 | Rebuilding an endpoint can create a mesh crossing that is not there                                                       | packages/geom/src/booleans/edgeCrossings.ts:74 (crossingsOf)    |     4 |     1 | low      |
| D22 | Trim returns a visible piece for a zero-width rectangle                                                                   | packages/geom/src/booleans/ops.ts:196 (pathTrim)                |     4 |     1 | low      |
| D23 | A mesh vertex that no triangle uses is still inserted as a junction and moves a triangle's boundary                       | packages/geom/src/booleans/meshJunctions.ts:71 (junctionRings)  |     5 |     1 | medium   |
