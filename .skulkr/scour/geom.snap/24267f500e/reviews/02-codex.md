## Port controls clamp a long chord before applying reach
- where: packages/geom/src/portCurve.ts:41 (portControls)
- scenario: For endpoints [-1e308, 0] and [1e308, 0] with outward normal [0, 1] and default reach 0.4, the outgoing handle should extend 8e307 along y, a representable value. The fallback clamps the chord to Number.MAX_VALUE first and produces about 7.19e307.
- evidence: read
- severity: low
- fix:
- size: function
- cause: saturation before scaling by reach
- confidence: sure

## Infinite port-curve sample count hangs the caller
- where: packages/geom/src/portCurve.ts:84 (portCurvePoints)
- scenario: A caller computes samples as Math.ceil(chordLength / step) with a zero step and passes the resulting Infinity to the public sampler. The loop continually appends start points with t = 0 and never returns, instead of rejecting an invalid sample count. The 2D wrapper forwards the count unchanged.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unvalidated loop bound
- confidence: sure

## Oblique bounded faces return a point farther away than the true nearest point
- where: packages/geom/src/snap/flat.ts:97 (nearestInSpan)
- scenario: With origin [0, 0], directions [1, 0] and [1, 1], and both parameter ranges [0, 1], querying [0, 1] yields clamped coefficients [0, 1] and point [1, 1], distance 1. The edge point [0.5, 0.5] is closer, at distance about 0.707. This can change both a snap's location and whether it is within tolerance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent coefficient clamping on an oblique basis
- confidence: sure

## Large finite perpendicular vectors are classified as parallel
- where: packages/geom/src/scalar.ts:61 (nearlyParallel)
- scenario: Directions [1e161, 0] and [0, 1e161] are perpendicular. The magnitude of the raw cross product and the scaled length product both overflow to Infinity. The comparison returns false and the helper classifies the directions as parallel, potentially rejecting a crossing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unscaled cross product and lengths
- confidence: sure

## Nearest-stroke snapping minimizes in world space and rejects valid screen-space hits
- where: packages/geom/src/snap/pathSnap.ts:291 (findPathSnaps)
- scenario: With only nearest enabled, probe (0, 10), stroke (0, 0)–(10, 10), scale {x: 10, y: 1}, and radius 10, the world-nearest point (5, 5) is over 50 pixels away and rejected. The screen-nearest point has x = y = 10/101 and is about 9.95 pixels away. A 10-pixel snap should hit the stroke.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection and acceptance use different metrics
- confidence: sure

## Required snaps consume the slots reserved for ordinary candidates
- where: packages/geom/src/snap/resolve.ts:157 (pool)
- scenario: With poolSize 1, one probe at delta [0, 0], a required target line x = 0, and a regular in-range target line y = 1, the required line takes slot zero. The second line is discarded, yielding [0, 0] with codimension 1. The documented pool keeps one ordinary candidate beside the required ones, allowing [0, 1] with codimension 2.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: required candidates count toward ordinary pool quota
- confidence: sure

## Pruning a required line discards a better combination that still meets it
- where: packages/geom/src/snap/resolve.ts:225 (prune)
- scenario: With delta0 [0, 0], a required target line x = 0 first in the pool, and an in-range ordinary target point [0, 1], the pair pins [0, 1]. Pruning removes the line because the point implies it. Search then treats the pair as having no required member and returns [0, 0] on the line alone, despite a codimension-two solution that meets the required target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redundancy pruning ignores required membership
- confidence: sure

## Fallback-only combinations can displace an available target
- where: packages/geom/src/snap/resolve.ts:171 (compareCombos)
- scenario: With unconstrained 2D input, delta0 [0, 0], an in-range target line x = 1 and a fallback point [2, 0], the candidates conflict. The fallback point wins on total codimension and occupies x, an axis already claimed by the target. That contradicts the fallback contract that it holds only unclaimed axes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: total codimension can outrank target presence
- confidence: sure

## A fallback can light an out-of-reach target mark
- where: packages/geom/src/snap/resolve.ts:259 (satisfiedBy)
- scenario: From [0, 0] with identity screen projection, a target x = 1 and fallback y = 5 combine at [1, 5]. A separate target y = 5 with 2px reach failed its own reach check, but appears in satisfied because the final point meets its locus and the target-only position [1, 0] is 1px from the start. The marked target is at least 5px from the start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reach for an incidental target measured at a point off its locus
- confidence: sure

## A discarded non-finite least-squares column poisons the kept coefficients
- where: packages/geom/src/snap/flat.ts:137 (solveLeastSquares)
- scenario: The columns [1, 0] and [Infinity, 0] with rhs [3, 0] leave the second coefficient zero, but back substitution evaluates Infinity times zero and returns NaN for the first coefficient. The finite direction can represent the projection alone, as orthonormalize does after dropping the non-finite column.
- evidence: read
- severity: low
- fix:
- size: function
- cause: back substitution includes discarded columns
- confidence: sure

## Converting a narrow rectangle before rotation can erase its width
- where: packages/geom/src/poseRotation.ts:51 (rectCorners)
- scenario: Rotating a RectPath at x = 10000 with width 0.0002, y = 0 and height 1 by a quarter turn about (10000, 0) should give a polygon with a y extent of 0.0002. The rectangle is stored as Float32 polygon coordinates before rotation, and both x coordinates round to 10000 below the auto-origin threshold, collapsing the polygon into a line even though the rotated coordinates are near zero and representable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coordinates quantized before applying the rotation
- confidence: sure

## A nonzero minor stretch disappears from capsule hit testing
- where: packages/geom/src/screenBand.ts:36 (stretchOf)
- scenario: For a point capsule at the origin with radius 1e17 and screen map diag(1, 1e-17), the mapped ellipse extends to y = 1. A probe at (0, 0.5) with zero slop should hit. Both q and r round to 0.5, s2 becomes zero, and the cap test sees a line instead of the ellipse.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subtractive cancellation computing the smaller singular value
- confidence: sure

## A finite uniform frame produces zero pixel extents when its determinant overflows
- where: packages/geom/src/pxExtent.ts:112 (pxExtentInFrame)
- scenario: With unit view scale, px = 8, and a frame whose linear part is diag(1e155, 1e155), both frame extents should be 8e-155. The determinant overflows to Infinity and both divisions return zero, erasing the tolerance for a nonsingular frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unscaled determinant overflows before division
- confidence: sure

## A bounded snap rejects valid points when its directions are redundant
- where: packages/geom/src/snap/resolve.ts:119 (spanHolds)
- scenario: For a locus at [0, 0] with directions [[1, 0], [1, 0]] and both intervals [0, 1], the allowed segment is x = 0 through x = 2. A probe already at [1.5, 0] meets it with coefficients [0.75, 0.75]. The least-squares solve drops the second direction and returns [1.5, 0], so the candidate is rejected. Flat explicitly permits dependent directions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: testing one coefficient representation instead of feasibility within the intervals
- confidence: sure

## The framed path drops a small shear even when it moves the rectangle visibly
- where: packages/geom/src/poseFrame.ts:107 (pathThroughPoseFrame)
- scenario: A rectangular path and pose spanning x = 0 to 20 and y = 0 to 1e9 with residual transform [1, 0, 5e-10, 1] have a top-to-bottom horizontal shift of 0.5 world units. poseFrameOf retains the shear, but pathThroughPoseFrame delegates the rect to transformPath, whose axis-aligned shortcut drops shear below 1e-9. The resulting path has vertical edges while the framed geometry does not.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: axis-alignment threshold ignores the spatial extent of the geometry
- confidence: sure

## Port control handles collapse for a nonzero chord whose square underflows
- where: packages/geom/src/portCurve.ts:40 (portControls)
- scenario: With a = [0, 0], b = [1e-200, 0], and outNormal = [0, 1], the default handle should end at [0, 4e-201]. The squared chord underflows to zero, so span is finite zero, the fallback is skipped, and the control point stays at a.
- evidence: read
- severity: low
- fix:
- size: function
- cause: norm computed by squaring unscaled chord components
- confidence: sure

## Files read
packages/geom/src/portCurve.ts
packages/geom/src/portCurve2.ts
packages/geom/src/poseFrame.ts
packages/geom/src/poseRotation.ts
packages/geom/src/pxExtent.ts
packages/geom/src/scalar.ts
packages/geom/src/screenBand.ts
packages/geom/src/snap/flat.ts
packages/geom/src/snap/pathSnap.ts
packages/geom/src/snap/resolve.ts

<!-- done: 16 findings, files read: 10 -->
