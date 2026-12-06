# geom.paths.part2_3: saturation

Repeated blind reviews of the area `geom.paths.part2_3` (12 files, 1651 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $1.87, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.3%). The next defect should cost about $0.23. `skulkr scour report geom.paths.part2_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.25 |    $0.12 |     0.3 |
|   2 | codex  |       18 |  16 |       18 |  16 |   2 |       50.0 |   32.0 |    64.0% | $0.59 |    $0.05 |     2.9 |
|   3 | codex  |       13 |   3 |       21 |   9 |  12 |       23.3 |    2.3 |    11.7% | $0.56 |    $0.07 |     2.7 |
|   4 | codex  |       16 |   1 |       22 |   6 |   5 |       24.7 |    2.7 |     7.9% | $0.61 |    $0.09 |     2.4 |
|   5 | codex  |       17 |   3 |       25 |   6 |   6 |       27.4 |    2.4 |     6.2% | $0.59 |    $0.10 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       26 |       29.4 |    3.4 |     7.8% |       – |
| claude      | Chao2     |        19 |        5 |       14.5 |    9.5 |    97.3% |       – |
| all sources | Chao2     |        25 |       29 |        5.0 |    9.6 |    13.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                               | where                                                                                                                    | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Identity affine fast path adds width to the translated x before differencing, so a rect at x=2**54 with width 1 comes out with width 0                                               | packages/geom/src/paths/transformPath.ts:23                                                                              |     – |     0 | low      |
| D2  | Synthesizing the move for an implicit subpath after close spreads the entire command and coordinate streams into constructor calls, throwing past the argument limit on large inputs | packages/geom/src/paths/splitSubpaths.ts:35 (placeSubpaths)                                                              |     2 |     3 | medium   |
| D3  | splitSubpaths omits the implied moveto when the path's first subpath opens without one                                                                                               | packages/geom/src/paths/splitSubpaths.ts:46 (placeSubpaths)                                                              |     2 |     4 | low      |
| D4  | zigzagPath never pushes the leading points when a contour starts on a zero-length segment                                                                                            | packages/geom/src/paths/zigzagPath.ts:36 (zigzagPath)                                                                    |     – |     0 | low      |
| D5  | tweenPaths drops a contour that has no segments on one side, so at(1) is not the second shape                                                                                        | packages/geom/src/paths/tweenPaths.ts:139 (subdivideTo), :218 (lerpContour)                                              |     – |     0 | low      |
| D6  | tugPathEnd keeps the end anchor's dangling handle on a straight extension piece, so the straight run comes out curved                                                                | packages/geom/src/paths/tugPathEnd.ts:205 (appendPieces)                                                                 |     3 |     2 | medium   |
| D7  | Curvature-mode tug tests a straight end with curvature === 0 while the extension uses a turn threshold, so a near-straight end is handled inconsistently                             | packages/geom/src/paths/tugPathEnd.ts:96 (lengthToward)                                                                  |     – |     0 | low      |
| D8  | Transforming an origin-free path leaves its implicit start at local zero instead of the mapped start, so the first segment and closing edge are wrong                                | packages/geom/src/paths/transform.ts (translatePolygonCopy); packages/geom/src/paths/transformPath.ts (transformPolygon) |     1 |     4 | medium   |
| D9  | Auto-alignment reverses destination contours independently, which changes the nonzero fill of compound shapes at the tween's destination                                             | packages/geom/src/paths/tweenPaths.ts (prepareTween, matchContours)                                                      |     1 |     4 | medium   |
| D10 | Deleting an anchor that was split near either end of a cubic does not recover the original cubic                                                                                     | packages/geom/src/paths/spanFit.ts:36 (fitCubicThroughDeletion)                                                          |     2 |     4 | medium   |
| D11 | Fractional spiro anchor indices in metadata throw during decoding                                                                                                                    | packages/geom/src/paths/spiroPath.ts:124 (spiroContoursOf)                                                               |     2 |     4 | low      |
| D12 | A closed two-point spiro has no solved return segment                                                                                                                                | packages/geom/src/paths/spiro.ts:244 (solveSpiro)                                                                        |     2 |     4 | medium   |
| D13 | Snipping one subpath discards unrelated move-only subpaths                                                                                                                           | packages/geom/src/paths/snipPath.ts:64 (snipPathAt)                                                                      |     2 |     4 | low      |
| D14 | Splitting a rebased implicit subpath (after a close) changes its start point                                                                                                         | packages/geom/src/paths/splitSubpaths.ts:50 (placeSubpaths)                                                              |     2 |     1 | low      |
| D15 | Promoting a rectangle to a path before applying a general affine rounds away geometry that could have been kept                                                                      | packages/geom/src/paths/transformPath.ts:39 (transformPath)                                                              |     2 |     3 | low      |
| D16 | Signed area and path reversal treat a rebased implicit start as the stored origin                                                                                                    | packages/geom/src/paths/winding.ts:50 (pathSignedArea), :143 (reversePath)                                               |     2 |     2 | low      |
| D17 | A closed spiro that repeats its first point cannot decode its own metadata                                                                                                           | packages/geom/src/paths/spiroPath.ts:64 (contourAnchors)                                                                 |     2 |     4 | medium   |
| D18 | Spiro-to-cubic conversion silently exceeds the caller's requested tolerance                                                                                                          | packages/geom/src/paths/spiroPath.ts:54 (cubicPieces)                                                                    |     2 |     3 | low      |
| D19 | An unmatched open line in a tween grows from its first anchor instead of its middle                                                                                                  | packages/geom/src/paths/tweenPaths.ts:76 (collapsed)                                                                     |     2 |     3 | medium   |
| D20 | zigzagPath deletes standalone single-anchor subpaths in a compound path                                                                                                              | packages/geom/src/paths/zigzagPath.ts:32 (zigzagPath)                                                                    |     2 |     3 | low      |
| D21 | Zigzag ridges bunch up on unevenly parameterized curves because samples are spaced by parameter, not arc length                                                                      | packages/geom/src/paths/zigzagPath.ts:51 (zigzagSamples)                                                                 |     2 |     2 | medium   |
| D22 | Editing one spiro contour can overwrite point kinds at a shared point on other contours                                                                                              | packages/geom/src/paths/spiroPath.ts:162 (spiroContoursFromControl)                                                      |     2 |     1 | medium   |
| D23 | Resolving a stale open-end reference can select an anchor on a closed subpath                                                                                                        | packages/geom/src/paths/tugPathEnd.ts:52 (pathEndAnchorIndex)                                                            |     2 |     2 | low      |
| D24 | Tween ignores startOffset when a closed target contour is paired with an open source contour                                                                                         | packages/geom/src/paths/tweenPaths.ts:118 (matchContours)                                                                |     3 |     2 | medium   |
| D25 | Reversing an explicitly closed polygon loses the corner spec on its closing anchor                                                                                                   | packages/geom/src/paths/winding.ts:123 (reversePath)                                                                     |     3 |     2 | medium   |
| D26 | A duplicated endpoint at a stroke's end leaves the tail frame without a usable heading, so the stroke cannot be tugged                                                               | packages/geom/src/paths/tugPathEnd.ts:144 (tailFrame)                                                                    |     4 |     1 | medium   |
| D27 | splitByClosure turns an empty close command into a closed subpath                                                                                                                    | packages/geom/src/paths/splitByClosure.ts:27 (splitByClosure)                                                            |     5 |     1 | low      |
| D28 | Rotating a far-out rect promotes it to a path that ignores autoOrigin: false                                                                                                         | packages/geom/src/paths/transformPath.ts:39 (transformPath)                                                              |     5 |     1 | low      |
| D29 | Default tween auto-alignment does quadratic work on large closed outlines                                                                                                            | packages/geom/src/paths/tweenPaths.ts:109 (matchContours)                                                                |     5 |     1 | medium   |
