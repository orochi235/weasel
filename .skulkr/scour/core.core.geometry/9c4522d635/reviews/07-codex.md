# core.core.geometry single-pass review

Reviewed the 12 files in the Skulkr area manifest at Weasel main commit `8555c85eec15ffd0028741c5241fad5fc471bfc9`. Main advanced during the review. The scoped files and area membership were identical at `1decdd5701a13f1b6869b906e832cd057ca0d848`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Pose adapters, affine resize, region hits, and visual bounds | 1 |

## GEO-01 · P3 · A collapsed group resize can preserve horizontal spread in a skewed leaf

At `packages/core/src/core/geometry/poseDescriptor.ts:241`, `remapRotatedLeaf` returns the old transform when a mapped axis collapses. For a leaf with zero rotation, width and height of 10, and transform `[1, 0, 1, 1]`, a shared resize to zero width produces a zero-width leaf box. Applying its retained shear still offsets the top and bottom of that box by −5 and +5 horizontally from the new center. The group affine maps both points to the same x coordinate. The resulting leaf bounds can therefore have horizontal extent even as the shared resize box reaches zero width.

Evidence is from the affine calculation and the shared resize caller. No runtime tests ran. Stopped after the requested single pass.
