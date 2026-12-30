# core.core.geometry: saturation

Repeated blind reviews of the area `core.core.geometry` (13 files, 1068 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.19. `skulkr ledger report core.core.geometry` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | claude |        3 |   2 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $0.91 |    $0.21 |     1.4 |
|   3 | claude |        3 |   1 |        6 |   3 |   3 |        7.0 |    1.0 |    16.7% | $0.70 |    $0.30 |     1.8 |
|   4 | claude |        2 |   0 |        6 |   2 |   3 |        6.5 |    0.5 |     9.1% | $0.66 |    $0.41 |     1.8 |
|   5 | claude |        1 |   0 |        6 |   2 |   3 |        6.5 |    0.5 |     9.5% | $0.55 |    $0.50 |     1.4 |
|   6 | codex  |        1 |   1 |        7 |   3 |   3 |        8.3 |    1.3 |    16.5% | $0.22 |    $0.46 |     0.1 |
|   7 | codex  |        1 |   0 |        7 |   2 |   4 |        7.4 |    0.4 |     8.6% | $0.14 |    $0.48 |     0.1 |
|   8 | claude |        3 |   1 |        8 |   3 |   3 |        9.3 |    1.3 |    13.7% | $1.26 |    $0.58 |     2.1 |
|   9 | codex  |        3 |   3 |       11 |   6 |   3 |       16.3 |    5.3 |    26.7% | $0.17 |    $0.43 |     0.2 |
|  10 | codex  |        9 |   7 |       18 |  11 |   5 |       28.9 |   10.9 |    34.5% | $0.49 |    $0.29 |     2.3 |
|  11 | codex  |       10 |   1 |       19 |   4 |  12 |       19.6 |    0.6 |     6.4% | $0.41 |    $0.30 |     2.2 |
|  12 | codex  |        8 |   1 |       20 |   5 |   6 |       21.9 |    1.9 |     8.7% | $0.45 |    $0.31 |     2.3 |
|  13 | codex  |       12 |   2 |       22 |   6 |   5 |       25.3 |    3.3 |     8.9% | $0.54 |    $0.30 |     2.8 |
|  14 | codex  |        7 |   6 |       28 |  12 |   5 |       41.4 |   13.4 |    17.1% | $0.54 |    $0.26 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        7 |          – |      – |        – |       – |
| all sources    | Chao2     |        14 |       28 |       14.0 |   46.0 |    62.2% |       – |
| codex × claude | Chapman   |         – |       28 |       74.0 |   46.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                    | where                                                                                                                    | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | An explicit descriptor rotation of zero leaves the bounds' old rotation in effect for visual bounds and frame consumers                                                                                   | packages/core/src/core/geometry/poseDescriptor.ts:265                                                                    |     1 |     1 |      1 | medium   |
| D2  | Coarse box >= check rejects exact boundary contact before outline intersection is tested in intersect mode                                                                                                | packages/core/src/core/geometry/regionHit.ts:121                                                                         |     1 |     5 |      0 | medium   |
| D3  | Union of two finite boxes overflows to an infinite extent in the final width subtraction                                                                                                                  | packages/core/src/core/geometry/unionBounds.ts:127 (unionBounds, unionAabb)                                              |     1 |     1 |      0 | low      |
| D4  | RECT_POSE_DESCRIPTOR.axes omits `transform`, so an animated skew/flip jumps instead of interpolating while `lerp` interpolates it                                                                         | packages/core/src/core/geometry/poseDescriptor.ts:139 (RECT_POSE_DESCRIPTOR.axes)                                        |     2 |     0 |      5 | medium   |
| D5  | booleanOfPaths 'subtract' with one operand subtracts an empty union, and with no operands reads undefined `paths[0]`                                                                                      | packages/core/src/core/geometry/booleanOfPaths.ts:18 (booleanOfPaths)                                                    |     2 |     0 |      3 | low      |
| D6  | poseOutline reads rotation straight off the raw pose fields, while regionBoundsOf reads it through the descriptor, so the outline and the bounds can disagree on rotation                                 | packages/core/src/core/geometry/regionHit.ts:101 (poseOutline)                                                           |     3 |     0 |      2 | low      |
| D7  | Collapsing a group to zero width keeps a leaf's old shear transform, so the leaf's geometry still extends sideways                                                                                        | packages/core/src/core/geometry/poseDescriptor.ts:254 (remapRotatedLeaf)                                                 |     6 |     2 |      0 | low      |
| D8  | A Path pose's lerp and axes keep the near end's float32 origin, so a midpoint far from that origin loses precision                                                                                        | packages/core/src/core/geometry/pathPoseDescriptor.ts:56 (pathPoseDescriptor.lerp); also :88 (axes.from), :92 (axes.add) |     8 |     0 |      1 | low      |
| D9  | targetTransformOf returns the shared mutable IDENTITY_TARGET for every untransformed target, so a caller changing one returned frame corrupts coordinate conversion and hit testing for unrelated targets | packages/core/src/core/geometry/targetFrame.ts:22 (targetTransformOf)                                                    |     9 |     1 |      0 | medium   |
| D10 | remapRotatedLeaf returns the new box with the old transform when a dimension scale is zero, so a skewed leaf loses its shear's extent along the surviving axis                                            | packages/core/src/core/geometry/poseDescriptor.ts:241 (remapRotatedLeaf)                                                 |     9 |     5 |      0 | medium   |
| D11 | Enclosed marquee selection skips a shape whose outline lies exactly on the marquee's right or bottom edge, while the same placement on the left or top edge can be selected                               | packages/core/src/core/geometry/regionHit.ts:171 (enclosed branch, polygonContainsPath)                                  |     9 |     2 |      0 | low      |
| D12 | Nonuniform Path-pose resize redraws rounded corners instead of stretching them                                                                                                                            | packages/core/src/core/geometry/pathPoseDescriptor.ts:49 (pathPoseDescriptor.remapBounds)                                |    10 |     3 |      0 | medium   |
| D13 | Animating a Path with an implicit start leaves that start behind                                                                                                                                          | packages/core/src/core/geometry/pathPoseDescriptor.ts:26 (withWorldCoords)                                               |    10 |     4 |      0 | medium   |
| D14 | A custom polygon-tagged rect pose is passed to the polygon hit kernel                                                                                                                                     | packages/core/src/core/geometry/regionHit.ts:83 (isSilhouettePose)                                                       |    10 |     4 |      0 | medium   |
| D15 | Polygon area bounds stay cached when a query changes descriptors                                                                                                                                          | packages/core/src/core/geometry/regionHit.ts:96 (regionBoundsOf)                                                         |    10 |     4 |      0 | medium   |
| D16 | Polygon-pose area picking ignores a custom painter's silhouette                                                                                                                                           | packages/core/src/core/geometry/regionHit.ts:175 (regionTakes)                                                           |    10 |     3 |      0 | medium   |
| D17 | A marquee around the origin selects an empty derived path                                                                                                                                                 | packages/core/src/core/geometry/regionHit.ts:134 (regionTakesByBounds)                                                   |    10 |     4 |      0 | medium   |
| D18 | Ink extents report spurious overhang on flipped boxes                                                                                                                                                     | packages/core/src/core/geometry/inkExtents.ts:23 (inkExtentsBetween)                                                     |    10 |     4 |      0 | low      |
| D19 | Intersect-mode area picking misses a marquee that overlaps only the width of a shape's stroke                                                                                                             | packages/core/src/core/geometry/regionHit.ts:176 (regionTakes)                                                           |    11 |     1 |      0 | medium   |
| D20 | Auto bounds discard the rotation of tagged rectangles that drawing and picking honor                                                                                                                      | packages/core/src/core/geometry/autoPoseDescriptor.ts:53 (AUTO_POSE_DESCRIPTOR.getRotation)                              |    12 |     2 |      0 | medium   |
| D21 | Insetting through a flip cannot round-trip asymmetric ink extents                                                                                                                                         | packages/core/src/core/geometry/inkExtents.ts:57 (insetBox)                                                              |    13 |     1 |      0 | low      |
| D22 | Boolean helper promises curve preservation on operations that flatten curves                                                                                                                              | packages/core/src/core/geometry/booleanOfPaths.ts:11 (booleanOfPaths)                                                    |    13 |     1 |      0 | low      |
| D23 | A rect-tagged pose cannot animate into a rotation or skew from its unframed state                                                                                                                         | packages/core/src/core/geometry/autoPoseDescriptor.ts:61 (AUTO_POSE_DESCRIPTOR.axes)                                     |    14 |     1 |      0 | medium   |
| D24 | Clearing the last frame on a rect-tagged pose disables subsequent rotation                                                                                                                                | packages/core/src/core/geometry/autoPoseDescriptor.ts:31 (isFramedRect)                                                  |    14 |     1 |      0 | medium   |
| D25 | Pose-target animations jump polygon corner radii instead of interpolating them                                                                                                                            | packages/core/src/core/geometry/pathPoseDescriptor.ts:130 (pathPoseDescriptor.axes)                                      |    14 |     1 |      0 | medium   |
| D26 | Flattening a sheared leaf changes where its local points land                                                                                                                                             | packages/core/src/core/geometry/poseDescriptor.ts:282 (remapRotatedLeaf)                                                 |    14 |     1 |      0 | medium   |
| D27 | A rotated rectangle can reject a corner returned by its own corner helper                                                                                                                                 | packages/core/src/core/geometry/rotatedRect.ts:63 (rotatedRectContainsPoint)                                             |    14 |     1 |      0 | low      |
| D28 | Subtracting with one operand can erase that operand                                                                                                                                                       | packages/core/src/core/geometry/booleanOfPaths.ts:21 (booleanOfPaths)                                                    |    14 |     1 |      0 | low      |
