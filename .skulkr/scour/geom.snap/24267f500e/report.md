# geom.snap: saturation

Repeated blind reviews of the area `geom.snap` (10 files, 1474 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D53 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr ledger report geom.snap` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.3 |
|   2 | codex  |       16 |  15 |       16 |  15 |   1 |       42.3 |   26.3 |    77.9% | $0.48 |    $0.04 |     2.9 |
|   3 | codex  |       19 |   9 |       25 |  15 |   9 |       33.3 |    8.3 |    26.0% | $0.55 |    $0.05 |     3.0 |
|   4 | codex  |       21 |   5 |       30 |  14 |   6 |       42.3 |   12.3 |    19.1% | $0.64 |    $0.06 |     3.3 |
|   5 | codex  |       14 |   0 |       30 |  11 |   6 |       38.1 |    8.1 |    12.2% | $0.46 |    $0.08 |     2.1 |
|   6 | codex  |        5 |   5 |       35 |  16 |   6 |       52.8 |   17.8 |    18.3% | $0.40 |    $0.08 |     2.1 |
|   7 | codex  |        8 |   6 |       40 |  19 |   8 |       59.3 |   19.3 |    20.1% | $0.45 |    $0.08 |     2.4 |
|   8 | codex  |        9 |   4 |       44 |  20 |   9 |       63.4 |   19.4 |    19.3% | $0.37 |    $0.08 |     1.7 |
|   9 | codex  |        5 |   0 |       44 |  18 |   9 |       60.0 |   16.0 |    16.5% | $0.40 |    $0.09 |     1.8 |
|  10 | codex  |        9 |   1 |       45 |  18 |   7 |       65.8 |   20.8 |    15.6% | $0.42 |    $0.10 |     2.1 |
|  11 | codex  |        7 |   5 |       50 |  23 |   7 |       84.4 |   34.4 |    19.5% | $0.50 |    $0.10 |     3.9 |
|  12 | codex  |        6 |   1 |       51 |  19 |  12 |       64.8 |   13.8 |    14.6% | $0.50 |    $0.11 |     3.5 |
|  13 | codex  |        6 |   3 |       54 |  22 |   9 |       78.8 |   24.8 |    16.7% | $0.50 |    $0.11 |     3.6 |
|  14 | codex  |        5 |   0 |       54 |  21 |   9 |       76.8 |   22.8 |    15.4% | $0.41 |    $0.12 |     2.9 |
|  15 | codex  |        4 |   1 |       55 |  22 |   9 |       80.1 |   25.1 |    15.7% | $0.41 |    $0.12 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       10 |       13.2 |    3.2 |    12.3% |       – |
| all sources | Chao2     |        16 |       56 |       15.0 |   27.6 |    16.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                 | where                                                          | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | Squared pixel-radius comparison overflows to Infinity vs Infinity and accepts a point outside the radius                                               | packages/geom/src/pxExtent.ts:74 (withinPxRadius)              |     – |     0 | low      |
| D2  | Nearest-path snap minimizes unscaled world distance but checks the screen-space radius, so with unequal axis scales a path inside the radius is missed | packages/geom/src/snap/pathSnap.ts (findPathSnaps)             |     1 |     5 | medium   |
| D3  | Port controls clamp a long chord before applying reach, so the control handles are placed wrong                                                        | packages/geom/src/portCurve.ts:41 (portControls)               |     2 |     4 | low      |
| D4  | An infinite port-curve sample count hangs the caller                                                                                                   | packages/geom/src/portCurve.ts:84 (portCurvePoints)            |     2 |     4 | medium   |
| D5  | Nearest point on an oblique bounded face returns a point farther away than the true nearest point                                                      | packages/geom/src/snap/flat.ts:97 (nearestInSpan)              |     2 |     4 | medium   |
| D6  | Large finite perpendicular vectors are classified as parallel                                                                                          | packages/geom/src/scalar.ts:61 (nearlyParallel)                |     2 |     2 | low      |
| D7  | Required snaps use up the pool slots reserved for ordinary candidates                                                                                  | packages/geom/src/snap/resolve.ts:157 (pool)                   |     2 |     4 | medium   |
| D8  | Pruning on a required line discards a better combination that still meets it                                                                           | packages/geom/src/snap/resolve.ts:225 (prune)                  |     2 |     4 | medium   |
| D9  | Combinations made only of fallbacks can displace an available target                                                                                   | packages/geom/src/snap/resolve.ts:171 (compareCombos)          |     2 |     2 | medium   |
| D10 | A fallback can light the mark of a target that is out of reach                                                                                         | packages/geom/src/snap/resolve.ts:259 (satisfiedBy)            |     2 |     1 | medium   |
| D11 | A discarded non-finite least-squares column still corrupts the kept coefficients                                                                       | packages/geom/src/snap/flat.ts:137 (solveLeastSquares)         |     2 |     1 | low      |
| D12 | Converting a narrow rectangle to corners before rotation can erase its width                                                                           | packages/geom/src/poseRotation.ts:51 (rectCorners)             |     2 |     2 | low      |
| D13 | A nonzero minor stretch is lost in capsule hit testing                                                                                                 | packages/geom/src/screenBand.ts:36 (stretchOf)                 |     2 |     3 | low      |
| D14 | A finite uniform frame whose determinant overflows produces zero pixel extents                                                                         | packages/geom/src/pxExtent.ts:112 (pxExtentInFrame)            |     2 |     4 | low      |
| D15 | A bounded snap with redundant directions rejects valid points                                                                                          | packages/geom/src/snap/resolve.ts:119 (spanHolds)              |     2 |     3 | medium   |
| D16 | The framed path drops a small shear even when it visibly moves the rectangle                                                                           | packages/geom/src/poseFrame.ts:107 (pathThroughPoseFrame)      |     2 |     4 | low      |
| D17 | Port control handles collapse for a nonzero chord whose square underflows                                                                              | packages/geom/src/portCurve.ts:40 (portControls)               |     2 |     3 | low      |
| D18 | A collapsed stroke band reports hits that are off its screen line                                                                                      | packages/geom/src/screenBand.ts:92 (quadWithinPx)              |     3 |     1 | low      |
| D19 | Lerp overflows to a non-finite value even when the extrapolated result is finite                                                                       | packages/geom/src/scalar.ts:49 (lerp)                          |     3 |     3 | low      |
| D20 | A standalone projection that falls off its span hides a valid combined snap                                                                            | packages/geom/src/snap/resolve.ts:141 (liveCandidates)         |     3 |     2 | medium   |
| D21 | The order fallbacks are extended in can hide a target's contribution to a snap                                                                         | packages/geom/src/snap/resolve.ts:183 (extend)                 |     3 |     3 | medium   |
| D22 | Assembling a large candidate pool can throw                                                                                                            | packages/geom/src/snap/resolve.ts:157 (pool)                   |     3 |     1 | low      |
| D23 | Rounded paths lose their original anchors as snap targets                                                                                              | packages/geom/src/snap/pathSnap.ts:105 (createPathSnapIndex)   |     3 |     1 | medium   |
| D24 | A perpendicular snap exactly one radius from the origin is rejected                                                                                    | packages/geom/src/snap/pathSnap.ts:283 (findPathSnaps)         |     3 |     1 | low      |
| D25 | Span tolerance scales with the length of a locus direction vector                                                                                      | packages/geom/src/snap/resolve.ts:120 (spanHolds)              |     3 |     1 | medium   |
| D26 | Quadrant deduplication can stall on a dense outline                                                                                                    | packages/geom/src/snap/pathSnap.ts:180 (quadrantPoints)        |     3 |     1 | medium   |
| D27 | Quadrant deduplication on a narrow closed path drops a distinct quadrant snap point                                                                    | packages/geom/src/snap/pathSnap.ts:180 (quadrantPoints)        |     4 |     2 | low      |
| D28 | The resolver rejects a guide even though its nearest screen point is within reach                                                                      | packages/geom/src/snap/resolve.ts:141 (liveCandidates)         |     4 |     1 | medium   |
| D29 | A required candidate the input already satisfies is never added as a member                                                                            | packages/geom/src/snap/resolve.ts:183 (extend)                 |     4 |     1 | low      |
| D30 | The satisfied list accepts malformed loci that the search rejects                                                                                      | packages/geom/src/snap/resolve.ts:257 (satisfiedBy)            |     4 |     2 | low      |
| D31 | Flat intersection reports contact across a gap larger than its tolerance                                                                               | packages/geom/src/snap/flat.ts:161 (intersectFlats)            |     4 |     1 | low      |
| D32 | N-dimensional port controls accept mismatched dimensions and return NaN                                                                                | packages/geom/src/portCurve.ts:28 (portControls)               |     6 |     2 | low      |
| D33 | Path snap queries can read target indices against a different list                                                                                     | packages/geom/src/snap/pathSnap.ts:242 (findPathSnaps)         |     6 |     3 | low      |
| D34 | A bounded face can be dropped even when it intersects the drag plane within reach                                                                      | packages/geom/src/snap/resolve.ts:157 (liveCandidates)         |     6 |     4 | medium   |
| D35 | A compatible required candidate can lose after a point pins the input                                                                                  | packages/geom/src/snap/resolve.ts:280 (search)                 |     6 |     5 | medium   |
| D36 | The resolver can reject a 3D guide whose closest screen point is within reach                                                                          | packages/geom/src/snap/resolve.ts:304 (screenMetricFor)        |     6 |     3 | medium   |
| D37 | A half-turn changes which rectangle corner starts the rotated path                                                                                     | packages/geom/src/poseRotation.ts:48 (rotatePathAbout)         |     7 |     4 | medium   |
| D38 | Bounded snap targets pass admission and then lose their endpoint snap                                                                                  | packages/geom/src/snap/resolve.ts:214 (extend)                 |     7 |     2 | medium   |
| D39 | A target pool filled by fallbacks drops the target before tier ranking                                                                                 | packages/geom/src/snap/resolve.ts:185 (pool)                   |     7 |     1 | medium   |
| D40 | The documented null-normal waypoint fallback leaves a kink                                                                                             | packages/geom/src/portCurve.ts:22 (portControls)               |     7 |     1 | low      |
| D41 | A collapsed snap metric can discard a stroke with eligible nearest points                                                                              | packages/geom/src/snap/pathSnap.ts:269 (findPathSnaps)         |     7 |     1 | low      |
| D42 | Translating a thin closed path can erase one quadrant snap                                                                                             | packages/geom/src/snap/quadrants.ts:64 (quadrantPoints)        |     7 |     4 | medium   |
| D43 | A bounded snap can be lost when it sorts before the guide that makes it feasible                                                                       | packages/geom/src/snap/resolve.ts:220 (extend)                 |     8 |     3 | medium   |
| D44 | Screen projection can erase a direction that the world flat keeps                                                                                      | packages/geom/src/snap/screenMetric.ts:25 (screenNearest)      |     8 |     1 | medium   |
| D45 | Bounded projection enumerates every free or fixed state even for repeated directions                                                                   | packages/geom/src/snap/flat.ts:101 (nearestInSpan)             |     8 |     1 | medium   |
| D46 | A small rect rotation about a remote pivot loses part of the translation                                                                               | packages/geom/src/poseRotation.ts:47 (rotatePathAbout)         |     8 |     1 | low      |
| D47 | The first intersection snap computes and deduplicates every crossing before looking near the pointer                                                   | packages/geom/src/snap/pathSnap.ts:113 (createPathSnapIndex)   |    10 |     1 | medium   |
| D48 | segmentMidT returns 0 instead of the middle for a zero-length curved segment                                                                           | packages/geom/src/snap/segmentFeatures.ts:15 (segmentMidT)     |     – |     0 | low      |
| D49 | segmentExtremaT lists a double root twice                                                                                                              | packages/geom/src/snap/segmentFeatures.ts:34 (segmentExtremaT) |     – |     0 | low      |
| D50 | Two nearby tangent snaps can both disappear because rootsOn drops both close roots                                                                     | packages/geom/src/snap/segmentFeatures.ts:51 (rootsOn)         |     – |     0 | medium   |
| D51 | Angle snapping can choose a line farther away than another allowed line                                                                                | packages/geom/src/snap/stepLine.ts:21 (stepLine)               |    11 |     1 | low      |
| D52 | Nearest snapping drops a whole segment when its projection lands on the drawing origin                                                                 | packages/geom/src/snap/pathSnap.ts:267 (findPathSnaps)         |    11 |     5 | medium   |
| D53 | A stationary Bézier cusp is offered as both a tangent and a perpendicular from arbitrary origins                                                       | packages/geom/src/snap/segmentFeatures.ts:64 (contactRoots)    |    11 |     5 | medium   |
| D54 | Perspective snapping discards a guide with a visible endpoint in reach when its first trial is clipped                                                 | packages/geom/src/snap/screenMetric.ts:96 (settle)             |    11 |     5 | medium   |
| D55 | Bounded projection can report a feasible result outside its within flat                                                                                | packages/geom/src/snap/boundedSpan.ts:167 (nearestInSpanOf)    |    11 |     3 | low      |
| D56 | A perspective combination fails reach even though its shared line contains an in-reach move                                                            | packages/geom/src/snap/resolve.ts:225 (extend)                 |    11 |     2 | medium   |
| D57 | A moved custom target can vanish from both its old and new positions                                                                                   | packages/geom/src/snap/pathSnap.ts:177 (targetsIn)             |    12 |     1 | low      |
| D58 | A perpendicular contact can disappear when it falls at a double root                                                                                   | packages/geom/src/snap/segmentFeatures.ts:72 (contactRoots)    |    13 |     1 | low      |
| D59 | A fallback can put a winning target's probe behind the camera                                                                                          | packages/geom/src/snap/resolve.ts:144 (reached)                |    13 |     1 | medium   |
| D60 | Two successive tolerated intersections can leave a winning member outside tolerance                                                                    | packages/geom/src/snap/resolve.ts:220 (extend)                 |    13 |     2 | medium   |
| D61 | The intersection of two distinct shallow-angle 3D lines can be returned as an entire line instead of a point                                           | packages/geom/src/snap/flat.ts:149 (intersectFlats)            |    15 |     1 | low      |
