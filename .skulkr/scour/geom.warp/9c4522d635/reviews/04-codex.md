## Warping a closed single-cubic loop erases the curve
- where: packages/geom/src/warp/warpPath.ts:49 (warpSubpath)
- scenario: Build a teardrop with M(0,0), C(100,0,100,100,0,0), Z and apply an identity warp. The path decoder correctly folds the closing cubic into a single anchor with two handles, but the segment count is zero and the output is only a point. The cubic should be sampled and retained as a closed loop.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: one-anchor loops counted as move-only subpaths
- confidence: sure

## An interior pin near the outline moves a boundary vertex instead of its own position
- where: packages/geom/src/warp/pinWarpMesh.ts:123 (placePin)
- scenario: On a 100 by 100 rectangle, hold the center and drag an interior pin at (50, 1) upwards. With the default spacing of 5, the pin is within the 1.25 snap band and holds (50, 0) instead. The smooth warp has no constraint taking (50, 1) to its requested target, despite the documented interior pin behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inside pins share the outline snapping path
- confidence: sure

## Changing a returned diagnostic mesh corrupts subsequent pin warps
- where: packages/geom/src/warp/pinWarp.ts:107 (pinWarpSolve)
- scenario: Get a solve result and transform its mesh vertices in place to display the diagnostic mesh in another coordinate system. The writable arrays belong to the cached rig. A later solve or map of the same source and pin positions reuses the changed mesh with the original factorization, frames and lookup buckets, so its pins and interpolation are inconsistent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: public result aliases cached rest mesh
- confidence: sure

## The untangler stores gradient changes from different objectives as curvature
- where: packages/geom/src/warp/arap.ts:194 (createArapSolver)
- scenario: On a hard pull that flips a triangle, a successful descent step remembers the gradient at the old softening. The next round computes its gradient at the reduced softening and L-BFGS treats their difference as curvature along the step. Even the first barrier-only round can use that mixed pair to scale its direction, so a positive pair can bend or shrink the search for reasons unrelated to the current energy and consume the round cap.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/lbfgs.ts, packages/geom/src/warp/injective.ts
- size: function
- cause: curvature history persists across objective changes
- confidence: likely

## The bare warp entry requires earcut even for quad maps
- where: packages/geom/src/warp/index.ts:11 (module exports)
- scenario: A consumer installs geom without the optional earcut peer and imports only bilinearQuad from the published warp entry using native ESM. The static re-exports load pinWarpMesh and its earcut import before any quad map can run. The entry documents earcut as needed for pin triangulation.
- evidence: read
- severity: medium
- fix: packages/geom/package.json, packages/geom/src/warp/pathWarp.ts
- size: design
- cause: dependency-free maps and triangulation share an eager entry
- confidence: sure

## The pin map jumps across gaps between disconnected pieces
- where: packages/geom/src/warp/cloughTocher.ts:155 (cloughTocherMap)
- scenario: Use two separated filled rectangles and pin one point on each. Move only the left pin up by 10. Each rectangle undergoes its own translation, and at the midpoint of their gap the locator switches from a triangle on the left to one on the right. The affine extensions approach outputs 10 units apart, so points off the outline do not follow the promised smooth extension. A separate open contour crossing the gap can pick up a sharp jump when warped with the rest of the path.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/meshMap.ts, packages/geom/src/warp/pinWarp.ts
- size: design
- cause: nearest-triangle selection switches between independent extrapolations
- confidence: sure

## The off-mesh extension uses an interior barycentric clamp in place of the closest boundary point
- where: packages/geom/src/warp/cloughTocher.ts:161 (cloughTocherMap)
- scenario: For a triangle with vertices (0,0), (10,0), (0,10), query (5,-5). The nearest point is (5,0), but clamping weights (1,0.5,-0.5) and renormalizing starts the tangent extension at (10/3,0). Under a non-affine pin warp the position and derivative along that edge vary, so the result differs from the documented nearest-boundary tangent continuation.
- evidence: read
- severity: low
- fix: packages/geom/src/warp/meshMap.ts
- size: function
- cause: barycentric renormalization does not project in world space
- confidence: sure

## An isolated anchor loses its corner data under an identity warp
- where: packages/geom/src/warp/warpPath.ts:50 (warpSubpath)
- scenario: Warp an editable path containing a move-only subpath with a stored corner setting using the identity map. Normal segment endpoints copy the setting with keepCorner, but the move-only path returns the mapped coordinates alone, losing the setting when the anchors are written back.
- evidence: read
- severity: low
- fix:
- size: line
- cause: move-only branch bypasses corner restoration
- confidence: sure

## Files read

packages/geom/src/warp/arap.ts
packages/geom/src/warp/arapPiece.ts
packages/geom/src/warp/arapSystem.ts
packages/geom/src/warp/cloughTocher.ts
packages/geom/src/warp/foldCases.ts
packages/geom/src/warp/index.ts
packages/geom/src/warp/injective.ts
packages/geom/src/warp/lbfgs.ts
packages/geom/src/warp/mesh.ts
packages/geom/src/warp/meshMap.ts
packages/geom/src/warp/pathWarp.ts
packages/geom/src/warp/pinWarp.ts
packages/geom/src/warp/pinWarpMesh.ts
packages/geom/src/warp/profileCholesky.ts
packages/geom/src/warp/quad.ts
packages/geom/src/warp/refine.ts
packages/geom/src/warp/warp.bench.ts
packages/geom/src/warp/warpPath.ts

<!-- done: 8 findings, files read: 18 -->
