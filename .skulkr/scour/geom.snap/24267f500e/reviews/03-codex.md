## Port normals get too short when the chord exceeds the double range
- where: packages/geom/src/portCurve.ts:41 (portControls)
- scenario: For endpoints [-1e308, 0] and [1e308, 0], an outgoing normal [0, 1], and the default reach, the first control has y about 7.19e307 instead of 8e307. The scaled chord is representable even though the chord itself is not.
- evidence: read
- severity: low
- fix: packages/geom/src/portCurve.ts
- size: function
- cause: chord saturated before applying reach
- confidence: sure

## Tiny nonzero chords give port normals zero reach
- where: packages/geom/src/portCurve.ts:38 (portControls)
- scenario: A chord from [0, 0] to [1e-170, 0] with normal [0, 1] returns a first control at the start instead of offsetting its y coordinate by 4e-171. The squared length underflows to zero and the fallback only handles non-finite spans.
- evidence: read
- severity: low
- fix: packages/geom/src/portCurve.ts
- size: function
- cause: squared norm underflow
- confidence: sure

## An infinite sample count never finishes sampling
- where: packages/geom/src/portCurve.ts:84 (portCurvePoints)
- scenario: Passing Infinity as the sample count, for example when deriving sample count from a length divided by zero spacing, keeps pushing points until allocation fails. The sampler should reject a non-finite count before allocating.
- evidence: read
- severity: low
- fix: packages/geom/src/portCurve.ts
- size: line
- cause: unvalidated loop bound
- confidence: sure

## A collapsed stroke band reports hits off its screen line
- where: packages/geom/src/screenBand.ts:92 (quadWithinPx)
- scenario: Map the capsule from (1e9,0) to (1e9,10), radius 1e-8, by diag(1,0) and test (1e9,5e-9) with zero slop. The image lies on y=0. Both ends map to the same point and both normal offsets round away at that x, so every quad edge has zero cross product and the off-line probe is reported inside.
- evidence: read
- severity: low
- fix: packages/geom/src/screenBand.ts
- size: function
- cause: inside test assumes nonzero quad area
- confidence: sure

## A small shear disappears from a framed rectangle's silhouette
- where: packages/geom/src/poseFrame.ts:107 (pathThroughPoseFrame)
- scenario: A rect from (0,0) with width 1e10 and height 10 and pose transform [1,1e-10,0,1] draws with its left and right sides shifted vertically by -0.5 and +0.5. The rect fast path in transformPath discards the shear coefficient below 1e-9 and returns an axis-aligned rect, so the silhouette disagrees with poseFrameOf.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: axis-alignment test ignores coordinate extent
- confidence: sure

## Lerp can overflow when the extrapolated result is finite
- where: packages/geom/src/scalar.ts:49 (lerp)
- scenario: lerp(-1e308, 0, 2) returns Infinity even though the extrapolated result is 1e308. The difference fits in a double, but doubling it before adding the start overflows.
- evidence: read
- severity: low
- fix: packages/geom/src/scalar.ts
- size: function
- cause: intermediate extrapolation overflow
- confidence: sure

## Clamping skew-basis coordinates misses the nearest point on a face
- where: packages/geom/src/snap/flat.ts:94 (nearestInSpan)
- scenario: For at=[0,0], dirs=[[1,0],[1,1]], both spans [0,1], and probe [0,1], the helper clamps the coefficients [-1,1] to [0,1] and returns [1,1]. The nearest point on the parallelogram is [0.5,0.5].
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/flat.ts
- size: function
- cause: independent coefficient clamping assumes orthogonal directions
- confidence: sure

## A dependent direction can hide a point inside a bounded flat
- where: packages/geom/src/snap/resolve.ts:117 (spanHolds)
- scenario: For a locus at [0,0], dirs=[[1,0],[1,0]], and spans [0,1] on both directions, the world point [1.5,0] is in the bounded flat via coefficients [0.75,0.75]. The span check rejects it because the least-squares solver drops the second column and tests only [1.5,0].
- evidence: read
- severity: low
- fix: packages/geom/src/snap/flat.ts
- size: design
- cause: one coefficient representation tested for a dependent basis
- confidence: sure

## An off-span standalone projection hides a valid combined snap
- where: packages/geom/src/snap/resolve.ts:141 (liveCandidates)
- scenario: From [11,4] in a 2D move, offer the target segment y=5 with x in [0,10] and a target guide x=10, both with reach 8. Their intersection [10,5] is on both loci and within reach. The resolver discards the segment because its standalone projection is [11,5], leaving the lower-ranked guide-only snap at [10,4].
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/resolve.ts
- size: function
- cause: standalone span failure prunes a candidate before combination
- confidence: sure

## A redundant required member prevents a higher-rank snap
- where: packages/geom/src/snap/resolve.ts:225 (prune)
- scenario: From [0,0], offer the required target line x=2 and an in-reach target point [2,3]. The point satisfies both and pins both axes. The combination drops the line as redundant and loses its required status, so search chooses the required line by itself and returns [2,0].
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/resolve.ts
- size: function
- cause: pruning discards the required status of a satisfied constraint
- confidence: sure

## Fallback ordering can hide the target contribution to a snap
- where: packages/geom/src/snap/resolve.ts:183 (extend)
- scenario: From [0,0], offer a target line x=2 and a fallback point [2,0] on the same probe with equal reach and lower order on the fallback. Their standalone screen displacements tie. Search visits the point first and stops at dimension zero, so it never sees the combination with target codimension one. Reversing their order finds that combination and includes the target member.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/resolve.ts
- size: function
- cause: search requires rank to increase at every ordered prefix
- confidence: sure

## Required candidates consume slots in the ordinary per-probe pool
- where: packages/geom/src/snap/resolve.ts:157 (pool)
- scenario: With poolSize=1, from [0,0] offer a required target line x=1 and an ordinary target line y=2 on the same probe, both with reach 8. The nearer required line takes the sole slot and drops the ordinary line, so the resolver misses [1,2]. The pool contract keeps the nearest ordinary candidates in addition to every required candidate.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/resolve.ts
- size: line
- cause: pool cutoff counts required entries
- confidence: sure

## Large candidate pools can throw while being assembled
- where: packages/geom/src/snap/resolve.ts:157 (pool)
- scenario: A caller supplies 200,000 in-reach candidates for one probe from dense geometry and sets poolSize to that count. Passing all retained candidates as arguments to push exceeds typical JavaScript argument limits and throws a RangeError.
- evidence: read
- severity: low
- fix: packages/geom/src/snap/resolve.ts
- size: line
- cause: unbounded argument spread
- confidence: sure

## Nearest stroke snapping can miss a line within pixel reach
- where: packages/geom/src/snap/pathSnap.ts:291 (findPathSnaps)
- scenario: With only nearest enabled, query the segment (0,0)–(10,10) from (0,2), with scale {x:10,y:1} and a radius of 3 pixels. The world-space nearest point (1,1) is about 10 pixels away and is rejected. The screen-space nearest point is about (0.02,0.02) in world coordinates and is within 2 pixels.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/pathSnap.ts
- size: function
- cause: nearest point minimized in world units but tested in screen units
- confidence: sure

## Rounded paths lose their original anchors as snap targets
- where: packages/geom/src/snap/pathSnap.ts:105 (createPathSnapIndex)
- scenario: An anchor-only query near the corner of a rectangle drawn as a polygon with a 10-unit corner radius finds no anchor at the authored corner. The index enumerates the ends of the resolved stroke segments, which are the fillet endpoints, instead of the path's actual anchors. The same enumeration misses the authored anchor of a standalone move-to because it has no incident segment.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/pathSnap.ts
- size: function
- cause: authored anchors derived from rounded stroke segments
- confidence: sure

## Perpendicular snaps exactly one radius from the origin are rejected
- where: packages/geom/src/snap/pathSnap.ts:283 (findPathSnaps)
- scenario: Draw from (0,0) toward a vertical segment from (8,-10) to (8,10), with the probe at (8,0), perpendicular enabled and radius 8 at unit scale. The foot is exactly 8 pixels from the start and directly under the probe. The strict greater-than test drops it even though only targets closer than the radius are documented to be dropped.
- evidence: read
- severity: low
- fix: packages/geom/src/snap/pathSnap.ts
- size: line
- cause: exclusive origin-radius boundary
- confidence: sure

## Span tolerance grows with the length of a locus direction
- where: packages/geom/src/snap/resolve.ts:120 (spanHolds)
- scenario: Use a locus at [0,0] with direction [1e8,0], interval [0,1], and the default world tolerance of 1e-6. A probe whose projected x is 1e8+50 passes because its coefficient is 1+5e-7, allowing a snap 50 world units beyond the segment. Expressing the same segment with a unit direction and interval [0,1e8] rejects the snap.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/resolve.ts
- size: function
- cause: world tolerance applied to basis coefficients
- confidence: sure

## Quadrant deduplication can stall on a dense outline
- where: packages/geom/src/snap/pathSnap.ts:180 (quadrantPoints)
- scenario: Enable quadrant snapping on a closed outline with 200,000 zigzag segments crossing the horizontal centerline at distinct x coordinates. Its first probe synchronously compares each crossing against every prior crossing, making roughly 20 billion distance checks before storing the targets.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/pathSnap.ts
- size: function
- cause: linear duplicate scan per crossing
- confidence: sure

## A finite full-rank frame can return zero pixel extents
- where: packages/geom/src/pxExtent.ts:112 (pxExtentInFrame)
- scenario: With unit view scale, px=1, and frame [1e-170,0,0,1e-170,0,0], both local extents should be 1e170. Multiplying the two frame scales underflows the determinant to zero and the function returns the singular-frame sentinel.
- evidence: read
- severity: low
- fix: packages/geom/src/pxExtent.ts
- size: function
- cause: unscaled determinant underflow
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

<!-- done: 19 findings, files read: 10 -->
