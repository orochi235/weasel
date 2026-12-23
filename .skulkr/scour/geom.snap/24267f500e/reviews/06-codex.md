## N-dimensional port controls accept mismatched dimensions and return NaN
- where: packages/geom/src/portCurve.ts:28 (portControls)
- scenario: A caller of the public nd API connects a 3D port at [0, 0, 0] to a waypoint stored as [10, 20]. Both arrays satisfy the signature. The third chord component reads undefined, contaminating the reach and the controls. The shared dimension should be enforced by the API or the mismatch rejected before producing a drawing.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent unshaped arrays for points and normals
- confidence: sure

## Path snap queries can read target indices against a different list
- where: packages/geom/src/snap/pathSnap.ts:242 (findPathSnaps)
- scenario: A custom PathSnapIndex supplies a fresh list of current centers on each targets('center') call. If the first call returns an empty snapshot and the second returns a center within reach, targetsIn indexes the second snapshot and returns 0. The caller reads index 0 from the first snapshot and throws at t.paths. A query should read and index the same snapshot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: target list fetched twice per kind
- confidence: sure

## A bounded face can be dropped even when it intersects the drag plane within reach
- where: packages/geom/src/snap/resolve.ts:157 (liveCandidates)
- scenario: In 3D with identity screen mapping, an origin probe and zero raw move, constrain input to z=y. Offer a face at x=0 with 5≤y≤10 and 0≤z≤10, plus a guide plane y=5, each with reach 10. They can jointly pin (0,5,5), about 7.1 units away. The face's initial clamp returns (0,5,0), off the input plane, so the face never enters the pool and the guide snaps alone.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/flat.ts
- size: design
- cause: sequential projections in place of projection onto the bounded intersection
- confidence: sure

## A compatible required candidate can lose after a point pins the input
- where: packages/geom/src/snap/resolve.ts:280 (search)
- scenario: In free 2D input from raw (0,0), offer an ordinary target at (0,1) and a required fallback line x=0, both for the origin probe with identity screen mapping. Targets are sorted first, so the point reaches dimension zero before search can add the required line. The required line then wins alone at (0,0), although (0,1) meets both and has higher target codimension.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: search stops at dimension zero before checking redundant required candidates
- confidence: sure

## The resolver can reject a 3D guide whose closest screen point is within reach
- where: packages/geom/src/snap/resolve.ts:304 (screenMetricFor)
- scenario: The kernel3d session supplies a 3D world point and returns two screen coordinates. Take an orthographic view where the drag plane z=0 projects to (4x,y) in relative pixels, an origin probe at zero raw move, and a guide x+y=10 on that plane with 12px reach. The nonsquare Jacobian triggers world projection to (5,5,0), which moves the probe over 20px and drops the guide. The screen-nearest point (10/17,160/17,0) moves it under 10px and qualifies.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/screenMetric.ts
- size: design
- cause: world-metric fallback for the normal 3D-to-2D projection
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
<!-- done: 5 findings, files read: 13 -->
