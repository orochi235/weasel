## Port control handles shrink when the chord exceeds the double range
- where: packages/geom/src/portCurve.ts:41 (portControls)
- scenario: For ports at (-1e308, 0) and (1e308, 0), vertical unit normals and default reach, the vertical control offsets should be 8e307. The fallback caps the chord before multiplying by 0.4 and returns offsets of about 7.19e307.
- evidence: read
- severity: low
- fix:
- size: function
- cause: chord saturated before applying reach
- confidence: sure

## Infinite sample count makes port-curve sampling run until resource exhaustion
- where: packages/geom/src/portCurve.ts:84 (portCurvePoints)
- scenario: A bad sampling setting or a count computed by dividing a length by zero can pass Infinity. The loop keeps appending the start point because s / Infinity is zero, exhausting memory instead of rejecting the count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unvalidated loop bound
- confidence: sure

## Linear extrapolation can overflow despite a representable result
- where: packages/geom/src/scalar.ts:45 (lerp)
- scenario: lerp(1e308, 1.7e308, -3) returns negative infinity because the product overflows before the addition. The extrapolated result is approximately -1.1e308.
- evidence: read
- severity: low
- fix:
- size: function
- cause: intermediate extrapolation overflow
- confidence: sure

## Nearest-path snapping projects in world space under non-uniform zoom
- where: packages/geom/src/snap/pathSnap.ts:291 (findPathSnaps)
- scenario: With only nearest enabled, a segment from (0, 0) to (10, 10), probe (0, 10), scale (4, 1), and radius 10, the world projection (5, 5) is rejected at about 20.6px. The actual nearest screen point maps to (10/17, 10/17), about 9.7px away, and should snap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unscaled nearest-point solve
- confidence: sure

## A skewed bounded face can return a point farther away than another point in the face
- where: packages/geom/src/snap/flat.ts:94 (nearestInSpan)
- scenario: For a face at (0, 0) with directions (1, 0) and (1, 1) and both coefficients in [0, 1], query (0, 1). The unconstrained coefficients (-1, 1) are clamped to (0, 1), yielding (1, 1). The actual nearest point is (0.5, 0.5).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent coefficient clamping in a skew basis
- confidence: sure

## Pruning a required constraint can keep the resolver from choosing a better snap that meets it
- where: packages/geom/src/snap/resolve.ts:220 (prune)
- scenario: From the origin in unrestricted 2D, offer a required target line x = 0 and an ordinary target point (0, 1) within reach. The point pins both dimensions and meets the required line, but pruning removes the required member. Search then favors the line alone and returns (0, 0) instead of including the required line in the two-dimensional snap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redundancy pruning ignores required membership
- confidence: sure

## The combination search skips a valid snap when an intermediate projection fails a span
- where: packages/geom/src/snap/resolve.ts:178 (extend)
- scenario: With unrestricted 3D input, identity screen projection, origin delta and reach 8, offer x = 0 bounded to -0.1 ≤ y ≤ 0.1, y + z = 2, and z = 2. Individual distances order the candidates as listed. The first two project to (0, 1, 1), outside the span, so the search drops that prefix. All three meet at (0, 0, 2), but the resolver returns at most two pinned dimensions.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/resolve.ts
- size: design
- cause: branch pruned by a nonmonotone span test
- confidence: sure

## Required candidates consume slots reserved for ordinary candidates
- where: packages/geom/src/snap/resolve.ts:157 (pool)
- scenario: In 2D with poolSize 1, give one probe a required line x = 0 through the raw position and an in-reach ordinary line y = 1. The required line consumes the only slot, dropping the ordinary line and leaving one dimension free. The documented pool keeps one ordinary candidate besides the required ones, allowing both lines to snap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pool indexes include required candidates
- confidence: sure

## A fallback point can displace an in-reach target line
- where: packages/geom/src/snap/resolve.ts:170 (compareCombos)
- scenario: From (0, 0) in unrestricted 2D, offer target line x = 2 with reach 8 and fallback point (1, 1) with unlimited reach. They cannot combine. The fallback wins with codimension two, losing the x position the target claims even though a fallback is documented to hold only axes no target claims.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: total codimension outranks target codimension
- confidence: sure

## A rejected non-finite locus still contributes a satisfied mark
- where: packages/geom/src/snap/resolve.ts:252 (satisfiedBy)
- scenario: At (3, 0) with identity screen projection, offer a candidate based there with direction (NaN, 1) and no span. Live validation rejects it, but the satisfied pass projects it after orthonormalize drops its bad direction. It appears in satisfied as a point and can display a snap mark for a rejected candidate.
- evidence: read
- severity: low
- fix:
- size: function
- cause: locus validation only in candidate selection
- confidence: sure

## Quadrant snapping merges compass points that are visibly separate at high zoom
- where: packages/geom/src/snap/pathSnap.ts:180 (quadrantPoints)
- scenario: A closed rect with width and height 4e-7 has four distinct intersections with its center axes. The fixed 1e-6 world-space deduplication keeps only the first. At scale 1e8, a 3px quadrant-only probe at another compass point misses even though the points are tens of pixels apart.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed world-space deduplication ignores feature size
- confidence: sure

## Pose-frame path conversion can erase an explicit shear on a rectangle
- where: packages/geom/src/poseFrame.ts:107 (pathThroughPoseFrame)
- scenario: Use a 1e10-wide RectPath and a matching pose with transform [1, 5e-10, 0, 1]. The frame draws a five-unit y difference from the left edge to the right edge. The rectangle shortcut in transformPath treats the off-diagonal as rounding and returns a horizontal rectangle, so the path used for geometry disagrees with the frame used to draw it.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: explicit shear falls below an absolute axis-alignment cutoff
- confidence: sure

## A nonsingular frame can return zero pixel extents
- where: packages/geom/src/pxExtent.ts:112 (pxExtentInFrame)
- scenario: With scale (1, 1), frame [1e-200, 0, 0, 1e-200, 0, 0], and px = 1, both extents should be 1e200. The determinant underflows to zero and the function returns zero on both axes as if the frame were singular.
- evidence: read
- severity: low
- fix:
- size: function
- cause: determinant underflow before normalization
- confidence: sure

## A finite screen map can turn a one-pixel cap into an unbounded hit region
- where: packages/geom/src/screenBand.ts:29 (stretchOf)
- scenario: Use a zero-length capsule at the origin with world radius 1e-308, no slop, and linear map diag(1e308, 1e308). The transformed cap has radius about 1px. The diagonal sum overflows before division by two, making both stretches infinite and accepting the probe (10, 0) as inside.
- evidence: read
- severity: low
- fix:
- size: function
- cause: SVD sums overflow before halving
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

<!-- done: 14 findings, files read: 10 -->
