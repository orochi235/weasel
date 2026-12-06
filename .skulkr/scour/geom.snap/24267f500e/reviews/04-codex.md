## Port controls shorten the handles when only the unscaled chord overflows
- where: packages/geom/src/portCurve.ts:41 (portControls)
- scenario: Route from (-1e308, 0) to (1e308, 0) with a vertical outgoing unit normal and the default reach. The true handle is 8e307, which fits in a double. The fallback clamps the chord before multiplying by 0.4 and returns a handle of about 7.19e307.
- evidence: read
- severity: low
- fix:
- size: function
- cause: chord saturated before applying reach
- confidence: sure

## Tiny nonzero chords lose their normal handles
- where: packages/geom/src/portCurve.ts:40 (portControls)
- scenario: Route from (0, 0) to (1e-170, 0) with outgoing normal (0, 1). Squaring the chord rounds to zero, so the first control equals the start instead of (0, 4e-171).
- evidence: read
- severity: low
- fix:
- size: function
- cause: squared chord underflow bypasses fallback
- confidence: sure

## An infinite sample count hangs port-curve sampling
- where: packages/geom/src/portCurve.ts:84 (portCurvePoints)
- scenario: Compute the sample count from length divided by a zero spacing and pass the resulting Infinity to either wrapper. Sampling continues allocating indefinitely until resource exhaustion instead of rejecting the count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded sample count
- confidence: sure

## Large perpendicular directions are classified as parallel
- where: packages/geom/src/scalar.ts:60 (nearlyParallel)
- scenario: Compare (1e160, 0) and (0, 1e160). The cross product overflows to Infinity, so the comparison returns true and can suppress a real crossing. The directions are 90 degrees apart.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unscaled cross product comparison
- confidence: sure

## Bounded projection returns the wrong point on a skew face
- where: packages/geom/src/snap/flat.ts:99 (nearestInSpan)
- scenario: For origin (0, 0), directions (1, 0) and (1, 1), both coefficients in [0, 1], and probe (0, 1), the unconstrained coefficients (-1, 1) clamp to (0, 1), returning world (1, 1). The closest point is (0.5, 0.5) along the diagonal edge.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independent clamping in a nonorthogonal basis
- confidence: sure

## Nearest-path snapping can miss a stroke within the screen radius
- where: packages/geom/src/snap/pathSnap.ts:291 (findPathSnaps)
- scenario: With nearest enabled alone, probe (0, 0) against the line segment from (0, 10) to (10, 0), scale (4, 1), and radius 12 px. The world projection (5, 5) is 20.6 px away and gets rejected. The screen projection corresponds to world (10/17, 160/17) and is about 9.7 px away. This also affects the geometry probe chosen on press by ownGeometryAt.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world-space minimization followed by a screen-space cutoff
- confidence: sure

## Narrow closed paths lose a distinct quadrant snap point
- where: packages/geom/src/snap/pathSnap.ts:180 (quadrantPoints)
- scenario: Request quadrant points for a rectangle from (0, 0) with width 5e-7 and height 10. Its horizontal centerline crosses opposite edges at (0, 5) and (5e-7, 5). The right edge is visited first, so the fixed world-space deduplication drops the left edge even when the query uses a scale that puts the two edges several pixels apart.
- evidence: read
- severity: low
- fix:
- size: function
- cause: position-only deduplication with an absolute world threshold
- confidence: sure

## The resolver can reject a guide whose nearest screen point is in reach
- where: packages/geom/src/snap/resolve.ts:141 (liveCandidates)
- scenario: With an unconstrained move, raw delta and probe at (0, 0), toScreen(x, y) = (4x, y), and a target line x+y=10 with 12 px reach, the resolver tries (5, 5) and discards the line at 20.6 px. The line offers a feasible snap at (10/17, 160/17), about 9.7 px away.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: world projection used to decide reach in screen space
- confidence: sure

## An earlier fallback point can prevent its target guide from becoming a member
- where: packages/geom/src/snap/resolve.ts:183 (extend)
- scenario: With raw delta (0, 0) in the full plane and ample reach, give a fallback point at (2, 0) lower order than a target line x=2. Both are 2 px away. Search tries the point first and stops at dimension zero. It tries the line second and cannot revisit the earlier point. The winner pins both axes with the fallback alone even though the target can pin x, as it does when the two orders are exchanged.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: search order excludes earlier dimension-reducing members
- confidence: sure

## Redundancy pruning removes the required member from a feasible winning combination
- where: packages/geom/src/snap/resolve.ts:226 (prune)
- scenario: From (0, 0) in the full plane, offer a required target line y=1 and an ordinary target point (2, 1), both in reach. Their combination pins both axes while satisfying the required line. Pruning drops the line before search checks the required flag, so the resolver picks the line alone at (0, 1) and loses the second snap axis.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pruning tests dimension without preserving required membership
- confidence: sure

## A required candidate already implied by the input never becomes a member
- where: packages/geom/src/snap/resolve.ts:183 (extend)
- scenario: Constrain input to y=0 and offer a required candidate on y=0. Every input move meets the candidate. The resolver discards it for adding zero codimension, then returns no members, violating the required-member contract even though the candidate appears in satisfied.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dimension guard ignores required membership
- confidence: sure

## Required candidates consume the ordinary candidate pool
- where: packages/geom/src/snap/resolve.ts:157 (pool)
- scenario: With poolSize 1, one probe at (0, 0), a required line x=1, and an ordinary line y=2, both guides fit within reach and their intersection is (1, 2). The required line sorts first, fills the ordinary slot, and leaves only x snapped. The documented pool keeps one ordinary candidate in addition to the required line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ordinary quota uses an index that includes required entries
- confidence: sure

## The satisfied list accepts malformed loci that the search rejects
- where: packages/geom/src/snap/resolve.ts:257 (satisfiedBy)
- scenario: Give the resolver an ordinary candidate anchored at (3, 0) with direction (NaN, 1), a probe at the origin, and raw delta (3, 0). liveCandidates rejects the invalid direction. satisfiedBy passes the locus to nearestOnFlat, which drops the direction and treats it as a point. The result lists the malformed candidate as satisfied and can show its mark.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inconsistent validation of candidate loci
- confidence: sure

## A bounded locus can reject a valid point when its directions repeat
- where: packages/geom/src/snap/resolve.ts:119 (spanHolds)
- scenario: A bounded target with origin (0, 0), two directions (1, 0), and both coefficient intervals [0, 1] contains (2, 0), attained with coefficients (1, 1). Least squares drops the repeated direction and returns (2, 0) as the coefficient pair. The span check rejects the point even though legal coefficients exist and Flat explicitly permits repeated directions.
- evidence: read
- severity: low
- fix: packages/geom/src/snap/flat.ts
- size: design
- cause: span membership tests one unconstrained coefficient representation
- confidence: sure

## A bounded guide is discarded before another guide can bring the move into its span
- where: packages/geom/src/snap/resolve.ts:141 (liveCandidates)
- scenario: In the full plane with raw delta (11, 0), give a horizontal target segment from (0, 1) to (10, 1) and a vertical target line x=10, each with reach 3. The horizontal projection at (11, 1) lies outside the segment, so the segment is discarded before combination search. The resolver moves to (10, 0), missing the valid two-axis snap at (10, 1).
- evidence: read
- severity: medium
- fix:
- size: design
- cause: singleton span rejection used to prune combinations
- confidence: sure

## Rotating a double-precision rectangle can collapse it before the rotation
- where: packages/geom/src/poseRotation.ts:46 (rotatePathAbout)
- scenario: Rotate a rect at (10000, 0) with width 0.0001 and height 1 by π about (5000, 0). The rect is first built as a polygon below the auto-origin threshold, so both x coordinates round to 10000 in Float32. The rotated path has zero width even though near the destination origin Float32 can represent the full width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rectangle corners quantized before applying the affine
- confidence: sure

## A shallow residual shear disappears from the framed rectangle path
- where: packages/geom/src/poseFrame.ts:107 (pathThroughPoseFrame)
- scenario: Frame a rect at (0, 0) of size (1e10, 10) with residual transform [1, 5e-10, 0, 1]. The pose frame changes y by 5 units across the rect. The rect handed to transformPath takes its near-axis-aligned branch and comes back flat, so the framed silhouette and the frame matrix disagree.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: absolute matrix epsilon discards visible shear across a large extent
- confidence: sure

## A tiny invertible frame reports zero pixel extent on both axes
- where: packages/geom/src/pxExtent.ts:112 (pxExtentInFrame)
- scenario: Ask for 1 px at unit zoom in a frame with diagonal (1e-200, 1e-200). Both extents should be 1e200. The determinant underflows to zero and the function returns the singular-frame result (0, 0).
- evidence: read
- severity: low
- fix:
- size: function
- cause: determinant evaluated at the original scale
- confidence: sure

## A highly compressed but nonzero stroke cap is treated as a line
- where: packages/geom/src/screenBand.ts:37 (stretchOf)
- scenario: Test screen point (-0.25, 5e-18) with zero slop against the radius-1 capsule from (0, 0) to (1, 0) under diag(1, 1e-17). The point lies inside the transformed start cap and beyond the straight part. The two half-sums both round to 0.5 and their subtraction gives s2=0, so the collapsed-cap test rejects it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subtractive cancellation in the smaller singular value
- confidence: sure

## Flat intersection can report contact across a gap greater than its tolerance
- where: packages/geom/src/snap/flat.ts:161 (intersectFlats)
- scenario: Intersect the zero-dimensional flats at [0] and [1e-170] with eps=1e-180. The squared gap underflows, so the function reports an intersection at [0] even though the points are farther apart than the requested tolerance.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unscaled squared gap
- confidence: sure

## Linear extrapolation can overflow when its result fits in a double
- where: packages/geom/src/scalar.ts:49 (lerp)
- scenario: Evaluate lerp(1e308, -7e307, 1.1). The difference itself fits in a double, so the function multiplies it by 1.1 before adding the start and returns -Infinity. The extrapolated result is about -8.7e307.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflowing intermediate product in extrapolation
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

<!-- done: 21 findings, files read: 10 -->
