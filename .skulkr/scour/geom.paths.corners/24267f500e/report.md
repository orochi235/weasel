# geom.paths.corners: saturation

Repeated blind reviews of the area `geom.paths.corners` (9 files, 1296 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D53 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report geom.paths.corners` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       15 |  13 |       15 |  13 |   2 |       36.1 |   21.1 |    58.5% | $0.28 |    $0.02 |     2.2 |
|   3 | codex  |       13 |   1 |       16 |   4 |  10 |       16.5 |    0.5 |     3.8% | $0.23 |    $0.03 |     2.2 |
|   4 | codex  |       14 |   2 |       18 |   4 |   4 |       19.5 |    1.5 |     5.5% | $0.23 |    $0.04 |     2.0 |
|   5 | codex  |       17 |   5 |       23 |   9 |   1 |       37.4 |   14.4 |    14.0% | $0.23 |    $0.04 |     2.2 |
|   6 | codex  |       16 |  13 |       36 |  22 |   1 |      132.3 |   96.3 |    29.2% | $0.50 |    $0.04 |     2.5 |
|   7 | codex  |        7 |   7 |       43 |  29 |   1 |      217.0 |  174.0 |    35.4% | $0.32 |    $0.04 |     1.4 |
|   8 | codex  |        8 |   5 |       48 |  31 |   4 |      153.1 |  105.1 |    33.6% | $0.36 |    $0.05 |     1.8 |
|   9 | codex  |        7 |   2 |       50 |  31 |   3 |      192.4 |  142.4 |    31.5% | $0.33 |    $0.05 |     1.7 |
|  10 | codex  |        6 |   1 |       51 |  31 |   3 |      195.2 |  144.2 |    29.8% | $0.34 |    $0.06 |     1.7 |
|  11 | codex  |        7 |   0 |       51 |  28 |   5 |      122.3 |   71.3 |    24.8% | $0.39 |    $0.06 |     2.2 |
|  12 | codex  |        4 |   4 |       55 |  32 |   5 |      148.9 |   93.9 |    27.5% | $0.37 |    $0.07 |     1.6 |
|  13 | codex  |        3 |   0 |       55 |  29 |   8 |      103.5 |   48.5 |    23.9% | $0.33 |    $0.07 |     1.4 |
|  14 | codex  |        4 |   2 |       57 |  30 |   8 |      109.2 |   52.2 |    24.0% | $0.34 |    $0.08 |     1.3 |
|  15 | codex  |        4 |   3 |       60 |  33 |   8 |      123.5 |   63.5 |    25.7% | $0.35 |    $0.08 |     1.4 |
|  16 | codex  |        5 |   0 |       60 |  31 |   8 |      116.3 |   56.3 |    23.2% | $0.38 |    $0.08 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       10.2 |    1.2 |    10.0% |       – |
| all sources | Chao2     |        21 |       60 |       16.0 |   57.2 |    23.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                | where                                                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The drape preview fills the unaffected gap between distant selected anchors.                          | packages/geom/src/paths/drape.ts (measureAnchorPath, drapeBand)                                           |     1 |     5 | medium   |
| D2  | Superellipse sampling can return a point far from the requested start at fraction zero.               | packages/geom/src/paths/cornerShape.ts (cornerShapePoint)                                                 |     1 |     5 | medium   |
| D3  | Tight corner fitting tolerances turn finite superellipses into right angles.                          | packages/geom/src/paths/cornerShape.ts:187 (cornerShapePieces)                                            |     2 |     4 | low      |
| D4  | An infinite corner index makes withCorner grow an array until it fails.                               | packages/geom/src/paths/cornerSpec.ts:60 (withCorner)                                                     |     2 |     3 | low      |
| D5  | Corner frames underestimate available room when a neighboring corner is already clamped.              | packages/geom/src/paths/corners.ts:84 (cornerFrames)                                                      |     2 |     4 | medium   |
| D6  | Rounding another vertex discards the source of an explicit line back to the contour start.            | packages/geom/src/paths/corners.ts:244 (emitContour)                                                      |     2 |     4 | medium   |
| D7  | Two cubic crossings within one sampling interval go undetected.                                       | packages/geom/src/paths/crossingsAmong.ts:25 (crossingsAmong)                                             |     2 |     4 | medium   |
| D8  | Intersecting chords can cause disjoint cubics to be reported as intersecting.                         | packages/geom/src/paths/crossingsAmong.ts:86 (refine)                                                     |     2 |     4 | medium   |
| D9  | The closing anchor can draw a corner but has no retrievable corner frame.                             | packages/geom/src/paths/corners.ts:110 (cornerFrameAt)                                                    |     2 |     1 | medium   |
| D10 | Zero-size rectangles produce cubic segments that polygon contours discard.                            | packages/geom/src/paths/cubicContours.ts:41 (pathToCubicContours)                                         |     2 |     4 | low      |
| D11 | Scaling a curvature source’s tangent changes the curvature comb.                                      | packages/geom/src/paths/curvature.ts:149 (toothAt)                                                        |     2 |     4 | low      |
| D12 | A comb tooth at an interior cusp reports curvature sampled at a different point.                      | packages/geom/src/paths/curvature.ts:149 (toothAt)                                                        |     2 |     3 | medium   |
| D13 | An infinite curvature comb sample request loops until resources are exhausted.                        | packages/geom/src/paths/curvature.ts:102 (sampleCount)                                                    |     2 |     3 | low      |
| D14 | A drape band draws a newly curved segment as a straight chord.                                        | packages/geom/src/paths/drape.ts:172 (drapeBand)                                                          |     2 |     3 | medium   |
| D15 | Zero-radius drape bands include short segments outside the radius.                                    | packages/geom/src/paths/drape.ts:234 (crossing)                                                           |     2 |     1 | low      |
| D16 | A zero-radius corner can leave an imported closing corner rounded.                                    | packages/geom/src/paths/corners.ts:60 (contourCuts)                                                       |     3 |     2 | medium   |
| D17 | An implicit subpath causes expansion to discard corner cuts on earlier valid contours.                | packages/geom/src/paths/corners.ts:176 (expand)                                                           |     4 |     1 | medium   |
| D18 | Measuring an empty closed subpath throws.                                                             | packages/geom/src/paths/drape.ts:74 (segmentControls)                                                     |     4 |     1 | low      |
| D19 | Interpolating a keyword corner to its equivalent numeric spelling jumps at the midpoint.              | packages/geom/src/paths/cornerSpec.ts:97 (lerpCorners)                                                    |     5 |     1 | medium   |
| D20 | A shape-only corner spec makes a growing corner pop in.                                               | packages/geom/src/paths/cornerSpec.ts:97 (lerpCorners)                                                    |     5 |     1 | medium   |
| D21 | A rounded join can meet the outgoing curve with its tangent pointing backward.                        | packages/geom/src/paths/corners.ts:280 (shapeFrame)                                                       |     5 |     1 | medium   |
| D22 | Curvature combs skip a closed cubic loop with one anchor.                                             | packages/geom/src/paths/curvature.ts:139 (curvatureComb)                                                  |     5 |     1 | medium   |
| D23 | An invalid drape sampling count loses all curved distance.                                            | packages/geom/src/paths/drape.ts:88 (measureAnchorPath)                                                   |     5 |     1 | low      |
| D24 | Corner expansion drops zero-length segments from subpaths it does not touch                           | packages/geom/src/paths/corners.ts:283 (emitContour)                                                      |     6 |     1 | medium   |
| D25 | Corner expansion moves the start of an origin-relative implicit contour to zero                       | packages/geom/src/paths/corners.ts:202 (expand)                                                           |     6 |     1 | medium   |
| D26 | A collinear cubic that doubles back loses crossings that lie outside its endpoint chord               | packages/geom/src/paths/crossingsAmong.ts:93 (flatnessOf)                                                 |     6 |     1 | medium   |
| D27 | Flattening a shallow curve into a line can erase two transverse crossings                             | packages/geom/src/paths/crossingsAmong.ts:73 (split)                                                      |     6 |     1 | low      |
| D28 | Short lines that are exactly perpendicular can be treated as parallel and miss their crossing         | packages/geom/src/paths/crossingsAmong.ts:118 (linesCross)                                                |     6 |     1 | low      |
| D29 | A short nonzero handle can give a cubic the wrong endpoint tangent                                    | packages/geom/src/paths/cubicMath.ts:40 (cubicTravelAt)                                                   |     6 |     1 | low      |
| D30 | Curvature comb sample-count validation runs or not depending on whether the path has a curved segment | packages/geom/src/paths/curvature.ts:147 (curvatureComb)                                                  |     6 |     1 | low      |
| D31 | Drape band boundaries shift when an edit adds or removes a handle                                     | packages/geom/src/paths/drape.ts:200 (drapeBand)                                                          |     6 |     1 | medium   |
| D32 | Negative uniform scaling erases a path's corner cuts                                                  | packages/geom/src/paths/cornerSpec.ts:87 (scaleCorners)                                                   |     6 |     1 | low      |
| D33 | Stationary quadratic and cubic segments bypass keepDots                                               | packages/geom/src/paths/cubicContours.ts:96 (pathToCubicContours)                                         |     6 |     1 | low      |
| D34 | Deduplicating independent crossings takes quadratic work                                              | packages/geom/src/paths/crossingsAmong.ts:52 (crossingsAmong)                                             |     6 |     1 | medium   |
| D35 | Lines that cross near both of their starts are mistaken for a shared endpoint and dropped             | packages/geom/src/paths/crossingsAmong.ts:51 (crossingsAmong)                                             |     6 |     1 | low      |
| D36 | withCorner accepts slots that corner expansion cannot address                                         | packages/geom/src/paths/cornerSpec.ts:75 (anchorCount)                                                    |     6 |     1 | low      |
| D37 | A finite corner parameter can make superellipse sampling lose both endpoints.                         | packages/geom/src/paths/cornerShape.ts:203 (cornerShapePoint)                                             |     7 |     1 | low      |
| D38 | Rounding an implicit start uses two different source anchors for the same corner.                     | packages/geom/src/paths/corners.ts:271 (emitContour)                                                      |     7 |     1 | medium   |
| D39 | Encoding a straight segment as a cubic hides real crossings.                                          | packages/geom/src/paths/crossingsAmong.ts:166 (split)                                                     |     7 |     5 | medium   |
| D40 | A cubic that only touches a line is reported as a transverse crossing.                                | packages/geom/src/paths/crossingsAmong.ts:134 (lineCurveCrossings)                                        |     7 |     5 | medium   |
| D41 | Anchor-preserving contour reads drop empty sides of a rectangle.                                      | packages/geom/src/paths/cubicContours.ts:56 (readCubicContours)                                           |     7 |     4 | low      |
| D42 | Travel direction flips before a cubic actually reverses.                                              | packages/geom/src/paths/cubicMath.ts:28 (cubicTravelAt)                                                   |     7 |     1 | low      |
| D43 | A zero-radius drape band becomes visible when coincident anchors separate.                            | packages/geom/src/paths/drape.ts:180 (drapeBand)                                                          |     7 |     1 | low      |
| D44 | Editing the closing-line alias of a corner can silently leave the visible corner unchanged.           | packages/geom/src/paths/cornerSpec.ts:76 (withCorners)                                                    |     8 |     3 | medium   |
| D45 | A zero-radius corner's shape choice is lost at an interpolation endpoint.                             | packages/geom/src/paths/cornerSpec.ts:122 (lerpCorners)                                                   |     8 |     2 | medium   |
| D46 | Resolving corners can drop a field the return type promises is present.                               | packages/geom/src/paths/corners.ts:171 (resolveCorners)                                                   |     8 |     2 | medium   |
| D47 | Closed-path drape measures and draws across corners that have been clipped off.                       | packages/geom/src/paths/drape.ts:90 (measureAnchorPath), packages/geom/src/paths/drape.ts:180 (drapeBand) |     8 |     2 | medium   |
| D48 | Corner interpolation treats two names for one closing corner as separate corners.                     | packages/geom/src/paths/cornerSpec.ts:122 (lerpCorners)                                                   |     8 |     4 | medium   |
| D49 | Expanding an unrelated corner replaces a closing curve's endpoint color with the move color.          | packages/geom/src/paths/corners.ts:281 (emitContour)                                                      |     9 |     2 | medium   |
| D50 | Drape scans every selected anchor for every segment on an interactive drag.                           | packages/geom/src/paths/drape.ts:180 (drapeBand)                                                          |     9 |     1 | medium   |
| D51 | Saturated closing-line cuts erase the source for the closing line's explicit endpoint.                | packages/geom/src/paths/corners.ts:284 (emitContour)                                                      |    10 |     1 | medium   |
| D52 | A closing corner can render while cornerAt reports it absent                                          | packages/geom/src/paths/cornerSpec.ts:20 (cornerAt)                                                       |    12 |     3 | medium   |
| D53 | Drape preview skips rounded corners added to the live geometry                                        | packages/geom/src/paths/drape.ts:219 (drapeBand)                                                          |    12 |     5 | medium   |
| D54 | Intersecting chords produce a crossing between disjoint cubics                                        | packages/geom/src/paths/crossingsAmong.ts:293 (refine)                                                    |    12 |     2 | medium   |
| D55 | A rounded seam assigns the incoming cut point to a different source anchor                            | packages/geom/src/paths/corners.ts:300 (emitContour)                                                      |    12 |     3 | medium   |
| D56 | Expanding a path with an ineffective corner reports invented anchor remapping                         | packages/geom/src/paths/corners.ts:210 (expand)                                                           |    14 |     1 | low      |
| D57 | Coincident curved segments produce spurious crossings at subdivision seams                            | packages/geom/src/paths/crossingsAmong.ts:202 (split)                                                     |    14 |     2 | medium   |
| D58 | Corner interpolation loses the active cut when a closing-line alias changes between keyframes         | packages/geom/src/paths/cornerSpec.ts:135 (lerpCorners)                                                   |    15 |     1 | medium   |
| D59 | A closed one-cubic loop cannot round its sharp seam                                                   | packages/geom/src/paths/corners.ts:59 (contourCuts)                                                       |    15 |     1 | medium   |
| D60 | A straight cubic with a stationary handle configuration can miss a transverse intersection            | packages/geom/src/paths/crossingsAmong.ts:205 (split)                                                     |    15 |     2 | medium   |
