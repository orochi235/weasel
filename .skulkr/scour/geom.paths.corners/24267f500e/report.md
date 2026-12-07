# geom.paths.corners: saturation

Repeated blind reviews of the area `geom.paths.corners` (8 files, 1296 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.08. `skulkr scour report geom.paths.corners` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       23 |       38.0 |   15.0 |    14.1% |       – |
| claude      | Chao2     |         4 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        10 |       23 |        5.0 |   16.2 |    14.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                     | where                                                             | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | The drape preview fills the unaffected gap between distant selected anchors.               | packages/geom/src/paths/drape.ts (measureAnchorPath, drapeBand)   |     1 |     5 | medium   |
| D2  | Superellipse sampling can return a point far from the requested start at fraction zero.    | packages/geom/src/paths/cornerShape.ts (cornerShapePoint)         |     1 |     5 | medium   |
| D3  | Tight corner fitting tolerances turn finite superellipses into right angles.               | packages/geom/src/paths/cornerShape.ts:187 (cornerShapePieces)    |     2 |     4 | low      |
| D4  | An infinite corner index makes withCorner grow an array until it fails.                    | packages/geom/src/paths/cornerSpec.ts:60 (withCorner)             |     2 |     3 | low      |
| D5  | Corner frames underestimate available room when a neighboring corner is already clamped.   | packages/geom/src/paths/corners.ts:84 (cornerFrames)              |     2 |     4 | medium   |
| D6  | Rounding another vertex discards the source of an explicit line back to the contour start. | packages/geom/src/paths/corners.ts:244 (emitContour)              |     2 |     4 | medium   |
| D7  | Two cubic crossings within one sampling interval go undetected.                            | packages/geom/src/paths/crossingsAmong.ts:25 (crossingsAmong)     |     2 |     4 | medium   |
| D8  | Intersecting chords can cause disjoint cubics to be reported as intersecting.              | packages/geom/src/paths/crossingsAmong.ts:86 (refine)             |     2 |     4 | medium   |
| D9  | The closing anchor can draw a corner but has no retrievable corner frame.                  | packages/geom/src/paths/corners.ts:110 (cornerFrameAt)            |     2 |     1 | medium   |
| D10 | Zero-size rectangles produce cubic segments that polygon contours discard.                 | packages/geom/src/paths/cubicContours.ts:41 (pathToCubicContours) |     2 |     4 | low      |
| D11 | Scaling a curvature source’s tangent changes the curvature comb.                           | packages/geom/src/paths/curvature.ts:149 (toothAt)                |     2 |     4 | low      |
| D12 | A comb tooth at an interior cusp reports curvature sampled at a different point.           | packages/geom/src/paths/curvature.ts:149 (toothAt)                |     2 |     3 | medium   |
| D13 | An infinite curvature comb sample request loops until resources are exhausted.             | packages/geom/src/paths/curvature.ts:102 (sampleCount)            |     2 |     3 | low      |
| D14 | A drape band draws a newly curved segment as a straight chord.                             | packages/geom/src/paths/drape.ts:172 (drapeBand)                  |     2 |     3 | medium   |
| D15 | Zero-radius drape bands include short segments outside the radius.                         | packages/geom/src/paths/drape.ts:234 (crossing)                   |     2 |     1 | low      |
| D16 | A zero-radius corner can leave an imported closing corner rounded.                         | packages/geom/src/paths/corners.ts:60 (contourCuts)               |     3 |     2 | medium   |
| D17 | An implicit subpath causes expansion to discard corner cuts on earlier valid contours.     | packages/geom/src/paths/corners.ts:176 (expand)                   |     4 |     1 | medium   |
| D18 | Measuring an empty closed subpath throws.                                                  | packages/geom/src/paths/drape.ts:74 (segmentControls)             |     4 |     1 | low      |
| D19 | Interpolating a keyword corner to its equivalent numeric spelling jumps at the midpoint.   | packages/geom/src/paths/cornerSpec.ts:97 (lerpCorners)            |     5 |     1 | medium   |
| D20 | A shape-only corner spec makes a growing corner pop in.                                    | packages/geom/src/paths/cornerSpec.ts:97 (lerpCorners)            |     5 |     1 | medium   |
| D21 | A rounded join can meet the outgoing curve with its tangent pointing backward.             | packages/geom/src/paths/corners.ts:280 (shapeFrame)               |     5 |     1 | medium   |
| D22 | Curvature combs skip a closed cubic loop with one anchor.                                  | packages/geom/src/paths/curvature.ts:139 (curvatureComb)          |     5 |     1 | medium   |
| D23 | An invalid drape sampling count loses all curved distance.                                 | packages/geom/src/paths/drape.ts:88 (measureAnchorPath)           |     5 |     1 | low      |
