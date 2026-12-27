## A cubic with a repeated handle snaps to an endpoint at a false tangent or perpendicular
- where: packages/geom/src/snap/segmentFeatures.ts:64 (contactRoots)
- scenario: For the ordinary SVG cubic `M0 0 C0 0 10 10 20 0`, draw from (0,20) with the probe at (0,0), an 8 px radius, and tangent or perpendicular snapping enabled. The repeated first handle makes the first derivative vanish at t=0, so both contact polynomials accept the endpoint. The limiting tangent is along (1,1), making the vertical line from the origin neither tangent nor perpendicular.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero first derivative accepted as directional contact
- confidence: sure

## Rejecting a nearest hit at the drawing origin loses an equally near point on the same curve
- where: packages/geom/src/snap/pathSnap.ts:268 (findPathSnaps)
- scenario: Use the documented one-axis collapse with `M0 0 Q10 20 20 0`, scale (0,1), origin and probe (0,0), radius 2, and kinds ['nearest']. Both endpoints are at zero screen distance. The world-distance tiebreak picks (0,0), which offer then rejects, so the query returns no hit even though (20,0) is eligible at zero screen distance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: origin exclusion applied after choosing one minimizer
- confidence: sure

## The intersection of two distinct shallow-angle 3D lines can be returned as an entire line
- where: packages/geom/src/snap/flat.ts:149 (intersectFlats)
- scenario: Intersect the lines through [0,0,0] with directions [0,0,1] and [8.5e-7,8.5e-7,1]. The relative separation of their directions is about 1.20e-6, above the 1e-6 rank cutoff in nearestBetweenFlats. The two normals of the tilted line each contribute only about 8.5e-7 outside the first line's normal space and are both dropped when computing the intersection directions. The result is the full z-axis, although the lines meet only at the origin. A move selected at z=10 is over 1e-5 world units off the tilted guide.
- evidence: read
- severity: low
- fix:
- size: function
- cause: separate direction and normal rank decisions disagree
- confidence: sure

## A perspective trial behind the near plane hides a visible segment within snap reach
- where: packages/geom/src/snap/screenMetric.ts:96 (settle)
- scenario: Use a perspective screen map [100x/z,100y/z] that returns non-finite values behind the near plane, as the kernel3d snap session does. From [0,0,1], measure the segment [0.02z,1+0.1z,z] for z in [-20,100] with the same line as within. The world-nearest point is at z≈0.89 and over 120 px away. The first screen-linearized solve minimizes x²+y² at z≈-9.62. Its projection is non-finite, so settle stops and returns the world-nearest point. The visible endpoint at z=100 is about 11.18 px away and should admit the segment at 15 px reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalid perspective step ends search without checking the visible span
- confidence: sure

## Files read

packages/geom/src/snap/boundedSpan.ts
packages/geom/src/snap/flat.ts
packages/geom/src/snap/minNorm.ts
packages/geom/src/snap/pathSnap.ts
packages/geom/src/snap/quadrants.ts
packages/geom/src/snap/resolve.bench.ts
packages/geom/src/snap/resolve.ts
packages/geom/src/snap/screenMetric.ts
packages/geom/src/snap/segmentFeatures.ts
packages/geom/src/snap/stepLine.ts

<!-- done: 4 findings, files read: 10 -->
