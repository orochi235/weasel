# geom.curves: saturation

Repeated blind reviews of the area `geom.curves` (19 files, 2546 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D33 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.35. `skulkr ledger report geom.curves` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.24 |        – |     0.1 |
|   2 | codex  |        9 |   9 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.43 |    $0.07 |     1.4 |
|   3 | codex  |        8 |   0 |        9 |   1 |   8 |        9.0 |    0.0 |     0.7% | $0.43 |    $0.12 |     1.1 |
|   4 | codex  |        9 |   3 |       12 |   3 |   4 |       12.8 |    0.8 |     6.1% | $0.50 |    $0.13 |     1.8 |
|   5 | codex  |        5 |   5 |       17 |   8 |   4 |       23.4 |    6.4 |    20.6% | $0.41 |    $0.12 |     1.8 |
|   6 | codex  |       11 |   7 |       24 |  11 |   8 |       30.3 |    6.3 |    20.3% | $0.48 |    $0.10 |     2.7 |
|   7 | codex  |        9 |   2 |       26 |   9 |   9 |       29.9 |    3.9 |    13.2% | $0.47 |    $0.11 |     2.2 |
|   8 | codex  |        5 |   2 |       28 |  11 |   8 |       34.6 |    6.6 |    16.3% | $0.36 |    $0.12 |     1.2 |
|   9 | codex  |        5 |   0 |       28 |   9 |  10 |       31.6 |    3.6 |    11.5% | $0.38 |    $0.13 |     1.5 |
|  10 | codex  |        5 |   5 |       33 |  14 |  10 |       41.8 |    8.8 |    18.3% | $0.44 |    $0.13 |     2.0 |
|  11 | codex  |        8 |   4 |       37 |  14 |  14 |       43.4 |    6.4 |    15.8% | $0.49 |    $0.13 |     2.9 |
|  12 | codex  |        5 |   1 |       38 |  15 |  10 |       48.3 |   10.3 |    16.9% | $0.41 |    $0.13 |     1.8 |
|  13 | codex  |        7 |   2 |       40 |  16 |  11 |       50.7 |   10.7 |    16.7% | $0.48 |    $0.14 |     2.7 |
|  14 | codex  |        5 |   0 |       40 |  15 |  12 |       48.7 |    8.7 |    14.7% | $0.43 |    $0.15 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       19.2 |    7.2 |    17.1% |       – |
| all sources | Chao2     |        15 |       41 |       14.0 |   10.0 |    15.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | meanScale returns infinity (or underflows) for large or small equal finite scales because the intermediate product overflows             | packages/geom/src/meanScale.ts:16 (meanScale)                              |     1 |     1 | low      |
| D2  | cubicBezierEasing returns progress far too small near a flat x endpoint because the absolute x-error threshold accepts the initial guess | packages/geom/src/easingSpec.ts:48 (cubicBezierEasing)                     |     – |     0 | low      |
| D3  | Squared-distance overflow makes cubic nearest-point search return the wrong point when candidates all compare as infinity                | packages/geom/src/nearest.ts:62                                            |     – |     0 | low      |
| D4  | Nearest-path queries can return a close command on a move-only contour.                                                                  | packages/geom/src/nearest.ts:161 (nearestOnPath)                           |     – |     0 | low      |
| D5  | A nested cache read publishes the outer value under the inner key                                                                        | packages/geom/src/bvh/settledCache.ts:48 (createSettledCache)              |     2 |     2 | low      |
| D6  | Quadratic curves change when a cubic-only handle is edited                                                                               | packages/geom/src/curves/bezierQuadratic.ts:7 (quadControl)                |     2 |     2 | medium   |
| D7  | A retraced lasso tip hides the lasso's interior                                                                                          | packages/geom/src/hitRegion.ts:88 (ringInteriorPoint)                      |     2 |     2 | medium   |
| D8  | Line-to-curve tangencies disappear between subdivision samples                                                                           | packages/geom/src/intersect/segmentIntersections.ts:194 (segmentCrossings) |     2 |     3 | medium   |
| D9  | Flat overlapping chords can report crossings between disjoint strokes                                                                    | packages/geom/src/intersect/segmentIntersections.ts:200 (segmentCrossings) |     2 |     2 | medium   |
| D10 | An overlap can exceed the caller's crossing limit                                                                                        | packages/geom/src/intersect/segmentIntersections.ts:168 (segmentCrossings) |     2 |     3 | low      |
| D11 | Writing a closed run deletes an explicitly authored final line anchor                                                                    | packages/geom/src/intersect/writeSubpaths.ts:24 (writeSubpaths)            |     2 |     3 | medium   |
| D12 | A local NURBS edit can vanish entirely from the rendered path                                                                            | packages/geom/src/curves/nurbs.ts:109 (toPath)                             |     2 |     3 | medium   |
| D13 | Offset flattening can accept a stroke edge outside the requested tolerance                                                               | packages/geom/src/flatten.ts:59 (edgesWithin)                              |     2 |     3 | medium   |
| D14 | An even-odd bow-tie ring can be reported as having no interior point                                                                     | packages/geom/src/hitRegion.ts:72 (ringInteriorPoint)                      |     4 |     1 | low      |
| D15 | Mutating the returned linear easing data changes future exports because shared data is handed out                                        | packages/geom/src/easingSpec.ts:66 (easingDataOf)                          |     4 |     1 | medium   |
| D16 | Nearest-point queries start an origin-relative implicit subpath at zero instead of at its actual start point                             | packages/geom/src/nearest.ts:150 (nearestOnPath)                           |     4 |     1 | medium   |
| D17 | NURBS endpoint curvature is evaluated at an interior parameter instead of at the endpoint                                                | packages/geom/src/curves/nurbs.ts:126 (curvatureAt)                        |     5 |     5 | medium   |
| D18 | NURBS path conversion cuts off tight bends near light-weight endpoints                                                                   | packages/geom/src/curves/nurbs.ts:114 (toPath)                             |     5 |     2 | medium   |
| D19 | Polygon hit regions can exclude a point exactly on a horizontal boundary                                                                 | packages/geom/src/hitRegion.ts:66 (onRing)                                 |     5 |     3 | medium   |
| D20 | Two quadratic strokes that touch can have no reported crossing                                                                           | packages/geom/src/intersect/segmentIntersections.ts:232 (segmentCrossings) |     5 |     5 | medium   |
| D21 | Empty subpaths shift the reported index of later crossings                                                                               | packages/geom/src/intersect/pathSegments.ts:27 (pathSegments)              |     5 |     1 | medium   |
| D22 | A cache builder that reads its own key can recurse until the stack overflows                                                             | packages/geom/src/bvh/settledCache.ts:49 (createSettledCache.read)         |     6 |     2 | low      |
| D23 | The command coordinate-count API types unsupported opcodes as valid numbers                                                              | packages/geom/src/commands.ts:52 (pathCommandCoordCount)                   |     6 |     1 | low      |
| D24 | A point-sized query rectangle misses an open stroke that passes through it                                                               | packages/geom/src/hitRegion.ts:105 (segmentMeets)                          |     6 |     4 | medium   |
| D25 | Crossing deduplication can stall on an ordinary dense grid                                                                               | packages/geom/src/intersect/pathCrossings.ts:60 (pathCrossings)            |     6 |     1 | medium   |
| D26 | Cubic easing exports can emit time handles the runtime already clamps                                                                    | packages/geom/src/easingSpec.ts:57 (easingBezier)                          |     6 |     2 | medium   |
| D27 | The root package documentation omits a required runtime dependency                                                                       | packages/geom/src/index.ts:1 (package documentation)                       |     6 |     1 | low      |
| D28 | A zero-size RectPath produces four stroke segments and self-crossings                                                                    | packages/geom/src/intersect/pathSegments.ts:27 (pathSegments)              |     6 |     2 | low      |
| D29 | Overlapping chords can invent a cut where the curves are disjoint                                                                        | packages/geom/src/intersect/segmentIntersections.ts:231 (segmentCrossings) |     7 |     2 | medium   |
| D30 | Offset flattening ignores errors past the finite chord's ends                                                                            | packages/geom/src/flatten.ts:61 (edgesWithin)                              |     7 |     1 | low      |
| D31 | Quadratic root solver returns the same real root twice                                                                                   | packages/geom/src/curve.ts:38 (quadraticRoots)                             |     8 |     1 | low      |
| D32 | A point on a diagonal polygon edge can be classified as interior instead of on the boundary                                              | packages/geom/src/hitRegion.ts:62 (onRing)                                 |     8 |     2 | medium   |
| D33 | Curvature comb uses the wrong normal at a corner between curve segments                                                                  | packages/geom/src/curves/curvatureSource.ts:16 (curvatureSourceOf)         |    10 |     5 | medium   |
| D34 | Segment intersection misses crossings through compound regions                                                                           | packages/geom/src/hitRegion.ts:131 (segmentMeets)                          |    10 |     5 | medium   |
| D35 | Moving disjoint quadratics far from the origin creates false contacts                                                                    | packages/geom/src/intersect/curveContact.ts:45 (curvePair)                 |    10 |     5 | medium   |
| D36 | Offset flattening accepts a chord that clips a bevel join beyond tolerance                                                               | packages/geom/src/flatten.ts:80 (edgesWithin)                              |    10 |     1 | medium   |
| D37 | Command coordinate lookup returns undefined through a number return type                                                                 | packages/geom/src/commands.ts:52 (pathCommandCoordCount)                   |    10 |     5 | low      |
| D38 | A distant NURBS anchor can erase the curvature reported at an unchanged end                                                              | packages/geom/src/curves/nurbs.ts:221 (curvatureAt)                        |    11 |     2 | medium   |
| D39 | Containment can stall on a straight polygon trace while searching for a ring interior point                                              | packages/geom/src/hitRegion.ts:96 (ringInteriorPoint)                      |    11 |     2 | medium   |
| D40 | Sampling a Spiro curvature comb repeats the full contour solve for every sample                                                          | packages/geom/src/curves/spiro.ts:14 (locate)                              |    11 |     1 | medium   |
| D41 | A stretched stroke can exceed the flattening tolerance at an open end                                                                    | packages/geom/src/flatten.ts:98 (edgeWithinIn)                             |    11 |     1 | medium   |
| D42 | Quadratic representation adds corners at smooth interior anchors                                                                         | packages/geom/src/curves/bezierQuadratic.ts:7 (quadControl)                |    12 |     1 | low      |
| D43 | The subdivision ceiling can return chords outside the requested tolerance                                                                | packages/geom/src/flatten.ts:179 (flattenQuadraticRec)                     |    13 |     1 | low      |
| D44 | A segment along a sloped polygon edge can be reported outside its own region                                                             | packages/geom/src/hitRegion.ts:189 (somePiece)                             |    13 |     1 | medium   |
