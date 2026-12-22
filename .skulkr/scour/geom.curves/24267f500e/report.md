# geom.curves: saturation

Repeated blind reviews of the area `geom.curves` (25 files, 2546 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.63). The next defect should cost about $0.13. `skulkr scour report geom.curves` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       14.6 |    1.6 |     9.9% |       – |
| all sources | Chao2     |         5 |       13 |        4.0 |    1.6 |     9.9% |       – |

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
