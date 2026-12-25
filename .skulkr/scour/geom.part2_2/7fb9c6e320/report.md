# geom.part2_2: saturation

Repeated blind reviews of the area `geom.part2_2` (8 files, 805 lines) at the frozen commit
`7fb9c6e320`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.40, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.40. `skulkr scour report geom.part2_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.29 |    $0.29 |     1.2 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.31 |    $0.60 |     1.1 |
|   3 | codex  |        1 |   0 |        1 |   0 |   0 |        1.0 |    0.0 |     0.0% | $0.29 |    $0.89 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        13 |       15 |       16.4 |    1.4 |     6.3% |       – |
| all sources | Chao2     |        13 |       15 |        3.0 |    1.4 |     6.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                   | where                                                     | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|------:|------:|----------|
| D1  | Squared pixel-radius comparison overflows to Infinity vs Infinity and accepts a point outside the radius | packages/geom/src/pxExtent.ts:74 (withinPxRadius)         |     – |     0 | low      |
| D2  | Port controls clamp a long chord before applying reach, so the control handles are placed wrong          | packages/geom/src/portCurve.ts:41 (portControls)          |     – |     0 | low      |
| D3  | An infinite port-curve sample count hangs the caller                                                     | packages/geom/src/portCurve.ts:84 (portCurvePoints)       |     – |     0 | medium   |
| D4  | Large finite perpendicular vectors are classified as parallel                                            | packages/geom/src/scalar.ts:61 (nearlyParallel)           |     – |     0 | low      |
| D5  | Converting a narrow rectangle to corners before rotation can erase its width                             | packages/geom/src/poseRotation.ts:51 (rectCorners)        |     – |     0 | low      |
| D6  | A nonzero minor stretch is lost in capsule hit testing                                                   | packages/geom/src/screenBand.ts:36 (stretchOf)            |     – |     0 | low      |
| D7  | A finite uniform frame whose determinant overflows produces zero pixel extents                           | packages/geom/src/pxExtent.ts:112 (pxExtentInFrame)       |     – |     0 | low      |
| D8  | The framed path drops a small shear even when it visibly moves the rectangle                             | packages/geom/src/poseFrame.ts:107 (pathThroughPoseFrame) |     – |     0 | low      |
| D9  | Port control handles collapse for a nonzero chord whose square underflows                                | packages/geom/src/portCurve.ts:40 (portControls)          |     – |     0 | low      |
| D10 | A collapsed stroke band reports hits that are off its screen line                                        | packages/geom/src/screenBand.ts:92 (quadWithinPx)         |     – |     0 | low      |
| D11 | Lerp overflows to a non-finite value even when the extrapolated result is finite                         | packages/geom/src/scalar.ts:49 (lerp)                     |     – |     0 | low      |
| D12 | N-dimensional port controls accept mismatched dimensions and return NaN                                  | packages/geom/src/portCurve.ts:28 (portControls)          |     – |     0 | low      |
| D13 | A half-turn changes which rectangle corner starts the rotated path                                       | packages/geom/src/poseRotation.ts:48 (rotatePathAbout)    |     – |     0 | medium   |
| D14 | The documented null-normal waypoint fallback leaves a kink                                               | packages/geom/src/portCurve.ts:22 (portControls)          |     – |     0 | low      |
| D15 | A small rect rotation about a remote pivot loses part of the translation                                 | packages/geom/src/poseRotation.ts:47 (rotatePathAbout)    |     – |     0 | low      |
| D16 | A collapsed closed triangle contributes a boundary to an empty fill                                      | packages/geom/src/resolvedFill.ts:42 (resolveFlatFill)    |     1 |     3 | medium   |
