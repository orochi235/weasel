# geom.paths.measure: saturation

Repeated blind reviews of the area `geom.paths.measure` (11 files, 1706 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report geom.paths.measure` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |
|   2 | codex  |       15 |  13 |       15 |  14 |   1 |       37.8 |   22.8 |    76.6% | $0.55 |    $0.05 |     2.8 |
|   3 | codex  |       12 |   3 |       18 |   9 |   8 |       21.4 |    3.4 |    17.0% | $0.54 |    $0.07 |     2.1 |
|   4 | codex  |       15 |   2 |       20 |   6 |   6 |       22.3 |    2.3 |     8.4% | $0.55 |    $0.09 |     2.3 |
|   5 | codex  |       14 |   2 |       22 |   5 |   6 |       23.7 |    1.7 |     5.5% | $0.63 |    $0.11 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       22 |       23.7 |    1.7 |     5.9% |       – |
| claude      | Chao2     |        19 |        9 |       16.1 |    7.1 |    36.8% |       – |
| all sources | Chao2     |        25 |       30 |        5.0 |    6.9 |    12.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                        | where                                                                                | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | mergeRegion's welder can map the same point to two different welded points, so a contour's last end and first start come apart                                | packages/geom/src/paths/mergeRegion.ts:233 (welder)                                  |     – |     0 | low      |
| D2  | mergeRegion runs quadratically in segment count: overlapCuts tests every segment pair and filledSide computes a full winding for each piece                   | packages/geom/src/paths/mergeRegion.ts:92 (overlapCuts), :325 (filledSide → winding) |     – |     0 | low      |
| D3  | pathInWorld can return the input Path instance instead of the fresh Path it promises                                                                          | packages/geom/src/paths/pathInWorld.ts:63 (pathInWorld)                              |     – |     0 | low      |
| D4  | pathFromD draws the path after an unknown leading command instead of drawing nothing                                                                          | packages/geom/src/paths/pathFromD.ts:68 (pathFromD)                                  |     – |     0 | low      |
| D5  | An out-of-range number in non-arc path data is dropped and the following arguments slide into its slot                                                        | packages/geom/src/paths/pathData.ts:63 (readNumbers)                                 |     2 |     3 | medium   |
| D6  | pointAlongPath with t = NaN returns a NaN station instead of a clamped one                                                                                    | packages/geom/src/paths/pathAt.ts:33 (pointAlongPath)                                |     – |     0 | low      |
| D7  | roundRectPath returns NaN coordinates for a NaN radius instead of a plain rectangle or a RangeError                                                           | packages/geom/src/paths/markers.ts:63 (roundRectPath)                                |     – |     0 | low      |
| D8  | pathFromD draws the complete argument groups of a command with the wrong argument count, though it is documented to end the path before that command          | packages/geom/src/paths/pathFromD.ts:96 (pathFromD)                                  |     – |     0 | low      |
| D9  | A world-space edit on a singular pose is stored untransformed but keeps the pose's transform, so it is transformed again on display and the round trip breaks | packages/geom/src/paths/pathInWorld.ts (worldEditToStorage)                          |     1 |     5 | medium   |
| D10 | A small weld tolerance or a large coordinate can make the welder hang during region merging                                                                   | packages/geom/src/paths/mergeRegion.ts:214 (welder)                                  |     2 |     4 | medium   |
| D11 | A self-crossing inside a single cubic is never cut, so merging misses it                                                                                      | packages/geom/src/paths/mergeRegion.ts:56 (mergeRegion)                              |     2 |     4 | medium   |
| D12 | Outlines that touch at a single point are stitched into one self-touching contour                                                                             | packages/geom/src/paths/mergeRegion.ts:347 (chain)                                   |     2 |     3 | medium   |
| D13 | A malformed repeated arc argument group can be skipped without ending the path                                                                                | packages/geom/src/paths/pathData.ts:74 (readArcArgs)                                 |     2 |     3 | medium   |
| D14 | A large SVG arc collapses when its endpoints are close together                                                                                               | packages/geom/src/paths/pathFromD.ts:265 (arcToCubics)                               |     2 |     4 | medium   |
| D15 | Projecting to world space reshapes rounded corners under skew or unequal scale                                                                                | packages/geom/src/paths/pathInWorld.ts:58 (pathInWorld)                              |     2 |     4 | medium   |
| D16 | A coarse heading tolerance can make a nonzero loop measure as length zero                                                                                     | packages/geom/src/paths/pathMeasure.ts:112 (measurePath)                             |     2 |     4 | medium   |
| D17 | The nearest station at a subpath end maps to a different point when passed to at()                                                                            | packages/geom/src/paths/pathMeasure.ts:161 (measurePath.nearest)                     |     2 |     2 | medium   |
| D18 | Region merging discards intersections that lie far from a long edge's endpoint                                                                                | packages/geom/src/paths/mergeRegion.ts:236 (crossingPoint)                           |     2 |     1 | medium   |
| D19 | The same edge encoded once as a line and once as a cubic leaves a doubled outline edge                                                                        | packages/geom/src/paths/mergeRegion.ts:138 (once)                                    |     2 |     3 | medium   |
| D20 | Snap geometry for an anchor drag gains straight extensions at rounded corners                                                                                 | packages/geom/src/paths/pathAwayFromAnchors.ts:17 (run)                              |     2 |     3 | medium   |
| D21 | A shallow circular extension can start away from its source endpoint                                                                                          | packages/geom/src/paths/pathEndExtension.ts:98 (arcPieces)                           |     2 |     2 | low      |
| D22 | The side probe can jump across a thin region and erase it                                                                                                     | packages/geom/src/paths/mergeRegion.ts:323 (filledSide)                              |     2 |     1 | low      |
| D23 | Unrecognized punctuation inside ordinary path arguments is silently removed instead of ending the path                                                        | packages/geom/src/paths/pathData.ts:61 (readNumbers)                                 |     3 |     2 | medium   |
| D24 | nearest returns a point that is not on the nearest station, even for a query lying on the curve                                                               | packages/geom/src/paths/pathMeasure.ts:153 (measurePath)                             |     3 |     2 | medium   |
| D25 | Tiny finite arc radii can make a valid SVG arc vanish                                                                                                         | packages/geom/src/paths/pathFromD.ts:246 (arcToCubics)                               |     3 |     2 | low      |
| D26 | roundRectPath still emits zero-length straight edges when the radius is just short of a pill                                                                  | packages/geom/src/paths/markers.ts:80 (roundRectPath)                                |     4 |     2 | low      |
| D27 | Sampling at a pen lift gives a point that disagrees with the length table                                                                                     | packages/geom/src/paths/pathMeasure.ts:238 (segmentAt)                               |     4 |     1 | medium   |
| D28 | An eased reach extension can end away from the boundary it found                                                                                              | packages/geom/src/paths/pathEndExtension.ts:153 (easedPieces)                        |     5 |     1 | medium   |
| D29 | Region merging misses intersections that fall between curve samples near an extremum                                                                          | packages/geom/src/paths/mergeRegion.ts:57 (mergeRegion)                              |     5 |     1 | medium   |
| D30 | roundRectPath writes duplicate consecutive points when the radius is half a side (pill shapes)                                                                | packages/geom/src/paths/markers.ts:79 (roundRectPath)                                |     – |     0 | low      |
