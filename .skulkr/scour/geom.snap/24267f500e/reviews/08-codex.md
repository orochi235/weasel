## A bounded snap can be lost when it sorts before the guide that makes it feasible
- where: packages/geom/src/snap/resolve.ts:220 (extend)
- scenario: With an origin probe, identity screen map, unrestricted 2D input and raw move (11,4), offer two targets within 5 px: the horizontal segment from (0,5) to (10,5) and the vertical guide x=8. The segment enters the pool at sqrt(2) px from its endpoint and sorts before the guide at 3 px. The search rejects the segment's singleton at (11,5) and never tries adding it after the guide. It selects (8,4) instead of the higher-codimension in-reach combination at (8,5).
- evidence: read
- severity: medium
- size: design
- cause: bounded candidate eligibility changes when extending a partial combination
- confidence: sure

## A full-rank target prevents a coincident required fallback from joining
- where: packages/geom/src/snap/resolve.ts:280 (search)
- scenario: For free 2D input, offer an in-reach point target at (2,1) and a required fallback point at (2,1) for the same origin probe. Targets sort first and the point target reduces the dimension to zero. The search stops at that branch before the required fallback can join under the explicit redundant-required rule in extend. It chooses the required fallback alone, losing the target-tier constraint and its member despite being able to satisfy both.
- evidence: read
- severity: medium
- size: line
- cause: recursion stops before a redundant required member can join
- confidence: sure

## Bounded projection checks the wrong point when input cuts across a face
- where: packages/geom/src/snap/resolve.ts:165 (liveCandidates)
- scenario: For a 3D origin probe constrained to the line (t,t,0), make the only candidate a required bounded face at z=0 with world x in [0,10] and y in [0,20]. Raw move (12,12,0) is clamped to (10,12,0), which is off the input line, so the candidate is dropped. The face and input meet along (t,t,0) for t in [0,10], with a feasible required snap at (10,10,0).
- evidence: read
- severity: medium
- size: design
- cause: projects onto the bounded locus before enforcing the input intersection
- confidence: sure

## Screen projection can erase a direction that the world flat keeps
- where: packages/geom/src/snap/screenMetric.ts:25 (screenNearest)
- scenario: Use input directions (1,0) and (1,0.001), identity origin, raw move (0,10) and an affine screen scale of (2000,1). In world units both directions survive and the flat is the entire plane. In screen units the raw directions differ by a relative angle of 5e-7 and least squares drops the second direction. Even without any candidates, resolveSnap returns (0,0) instead of the valid zero-distance move (0,10).
- evidence: read
- severity: medium
- size: function
- cause: repeats rank selection on the original basis in screen space
- confidence: sure

## Bounded projection enumerates every free or fixed state even for repeated directions
- where: packages/geom/src/snap/flat.ts:101 (nearestInSpan)
- scenario: A bounded flat formed by summing 20 horizontal unit contributions, each with range [0,1], is a segment from (0,0) to (20,0). Asking for its nearest point to (21,0) rejects the all-free case and visits all 3^20 states even after finding the exact endpoint. Repeated directions are explicitly supported and this one-dimensional projection can hang a caller.
- evidence: read
- severity: medium
- size: design
- cause: exponential enumeration over declared directions instead of effective geometry
- confidence: sure

## A half turn changes which rectangle corner starts the rotated path
- where: packages/geom/src/poseRotation.ts:48 (rotatePathAbout)
- scenario: Rotate a rectangle at (0,0) of size 10 by 6 about (5,3) by π. Its first corner (0,0) should become (10,6), as the quarter-turn test expects for the corresponding rotated corner. The rectangle fast path normalizes the bounds and rectCorners starts at (0,0) again. A caller walking or trimming the rotated outline from its first command gets a start half a perimeter away from the rotated original.
- evidence: read
- severity: medium
- size: function
- cause: regenerates corners from normalized bounds after the rotation
- confidence: sure

## A small rect rotation about a remote pivot loses part of the translation
- where: packages/geom/src/poseRotation.ts:47 (rotatePathAbout)
- scenario: Rotate a 10-by-10 rect at (0,100000000) about (0,0) by 5e-10 radians. All four corners should shift about 0.05 world units left. The rect fast path drops the off-diagonal term from the absolute corner coordinates, so the polygon starts at x=0 while the equivalent input polygon starts near x=-0.05. A zoomed view with rebased coordinates can expose the full shift.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/transformPath.ts
- size: line
- cause: treats edge-relative slant tolerance as permission to discard absolute cross terms
- confidence: sure

## Translating a small outline far from the origin collapses its quadrant targets
- where: packages/geom/src/snap/quadrants.ts:64 (quadrantPoints)
- scenario: A closed 0.25-by-0.25 square at x=1000000000 using a path origin to preserve its local coordinates has four distinct centerline crossings. The deduplication radius becomes roughly 1 world unit, so the first crossing suppresses every other one. The same square near zero offers all four.
- evidence: read
- severity: medium
- size: line
- cause: deduplication radius scales with absolute position
- confidence: sure

## Static path snapping can look up BVH hits in a different target list
- where: packages/geom/src/snap/pathSnap.ts:242 (findPathSnaps)
- scenario: A custom PathSnapIndex implements targets('anchor') by taking a target snapshot from its live data, alternating scan order on each call. For two anchors at (0,0) and (100,0), probing within radius 2 of the first one builds the BVH using the second snapshot but reads the matching index from the first snapshot. The distant anchor is rejected and the nearby one is missed. The interface allows a fresh list and targetsIn already accounts for it changing identity.
- evidence: read
- severity: low
- size: function
- cause: queries targets twice for one lookup
- confidence: sure

## Files read

packages/geom/src/portCurve.ts
packages/geom/src/portCurve2.ts
packages/geom/src/poseFrame.ts
packages/geom/src/poseRotation.ts
packages/geom/src/pxExtent.ts
packages/geom/src/resolvedFill.ts
packages/geom/src/scalar.ts
packages/geom/src/screenBand.ts
packages/geom/src/snap/flat.ts
packages/geom/src/snap/pathSnap.ts
packages/geom/src/snap/quadrants.ts
packages/geom/src/snap/resolve.ts
packages/geom/src/snap/screenMetric.ts

<!-- done: 9 findings, files read: 13 -->
