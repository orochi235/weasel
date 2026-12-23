## Duplicate pin indices give unpinned islands a different motion from the pinned island
- where: packages/geom/src/warp/arap.ts:150 (createArapSolver)
- scenario: Pin the same vertex twice, with rest position (0,0) and targets (10,0) and (20,0), in a mesh with two disconnected triangles. The pinned triangle translates by 10 because the first index wins in pinAt, but the unpinned triangle translates by 15 because the whole-mesh fit includes both entries. The islands should follow the same effective pin set.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: duplicate pins removed from only one fit
- confidence: sure

## Outline pins can miss their requested targets on straight edges
- where: packages/geom/src/warp/pinWarpMesh.ts:134 (placePin)
- scenario: On a 100 by 100 rectangle at default density, hold the pin at (1,0) and drag the pin at (0,0) to (-20,0). The lattice spacing is 5 and the snap radius is 1.25, so both pins bind to (0,0). The solver averages the drags and sends the dragged vertex to (-10,0), although these are distinct points on the outline and each should get its own vertex.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: outline vertex reuse based on mesh spacing
- confidence: sure

## Off-shape points jump between independently moved islands
- where: packages/geom/src/warp/meshMap.ts:100 (meshLocator)
- scenario: Use two equal squares with x ranges [0,10] and [30,40] and the same y range [0,10]. Hold the left square with one pin and move the right square up 10 with one pin. At y=5, points approaching x=20 from the left get the identity extension, while points approaching from the right get the translated extension. The two limits differ by 10 even though the map is documented to extend smoothly outside the outline. An open subpath in this gap can visibly jump during a pin warp.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/cloughTocher.ts, packages/geom/src/warp/pinWarp.ts
- size: design
- cause: exclusive nearest-triangle extrapolation
- confidence: sure

## Smooth interpolation can fold a strip whose mesh triangles all retain their winding
- where: packages/geom/src/warp/cloughTocher.ts:38 (vertexDerivatives)
- scenario: Triangulate three adjacent unit squares with the same diagonal in each. Keep y fixed and move their column x positions from [0,1,2,3] to [0,1,1.1,2.1]. All triangles still have positive area. The bottom edge of the squeezed square has x secant 0.1, but its two endpoint x derivatives sum to 1.1 because each averages in the adjacent unstretched square. The cubic's midpoint x derivative is 1.5 × 0.1 − 0.25 × 1.1 = −0.125, so the rendered outline doubles back on an edge that the mesh solver leaves forward.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: unconstrained averaging of derivatives across a compressed span
- confidence: sure

## Inverse lookup stalls even when a flattened warp has an exact preimage
- where: packages/geom/src/warp/pinWarp.ts:160 (unwarpPoint)
- scenario: Map a box to the line (0,x), which a bilinear plane warp can do by aligning its corner controls. Invert target (0,5) from the default guess (0,5). The Jacobian is singular and the fallback steps only in y, which the map ignores. Every trial has the original miss and the function returns the starting point, even though (5,5) maps to the target exactly.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: singular fallback uses output-space error as input-space direction
- confidence: sure

## Scaling a path preserves the old rounding radius in output units
- where: packages/geom/src/warp/warpPath.ts:72 (warpSubpath)
- scenario: Warp a 100 by 100 rectangle with radius-10 corners using (x,y) → (2x,2y). The refitter maps the sharp anchor coordinates and copies each original corner spec unchanged. The output is a 200 by 200 rectangle with radius-10 corners, while pointwise mapping of the visible outline yields radius 20. This exceeds the default 0.5 tolerance even with exact fitting of the sampled segments.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: refitting unresolved corners and copying source-space radii
- confidence: sure

## The injectivity check misses a connected mesh that overlaps itself
- where: packages/geom/src/warp/injective.ts:200 (turnedOver)
- scenario: Triangulate the ring between two concentric regular octagons by splitting each of the eight sectors into two triangles. Pin its vertices and double every vertex's polar angle while keeping its radius. Each sector now covers 90 degrees and every triangle still has its original winding, but opposite sectors land on top of each other. The check reports no fold, so the solve exposes neither the overlap nor the impossibility of an injective result with those pins.
- evidence: read
- severity: low
- fix: packages/geom/src/warp/arap.ts
- size: design
- cause: local orientation used as a global injectivity test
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
<!-- done: 7 findings, files read: 18 -->
