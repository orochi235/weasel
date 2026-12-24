## Pins on a straight outline can miss their drag targets
- where: packages/geom/src/warp/pinWarpMesh.ts:134 (placePin)
- scenario: Pin a 100 × 100 square at (1, 0) and (0, 0), then hold the corner and drag the other pin. With the default lattice spacing of 5, both pins are assigned the corner vertex and their drags are averaged. The distinct points on the outline should each hold their own target as described by pinWarpMesh.
- evidence: read
- severity: medium
- size: function
- cause: endpoint snap merges distinct outline points
- confidence: sure

## Pin warp jumps across the gap between independently moved pieces
- where: packages/geom/src/warp/meshMap.ts:101 (meshLocator)
- scenario: Put one pin on each of two squares separated by a horizontal gap. Hold the left square and drag the right square 20 units down. For points along a horizontal line through the middle of the gap, the nearest triangle switches from the left square to the right square at the bisector. The two one-pin pieces are rigid translations, so even the extrapolated values differ by 20 units there. The advertised smooth continuation instead tears an unfilled stroke crossing the gap or gives inverse pin placement a discontinuous map.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/pinWarp.ts, packages/geom/src/warp/cloughTocher.ts
- size: design
- cause: hard switch between independent boundary extrapolants
- confidence: sure

## Warp fits the bare anchors and rounds the result in output units
- where: packages/geom/src/warp/warpPath.ts:40 (warpPath)
- scenario: Warp a 100-unit square with 10-unit rounded corners through a plane warp that doubles both axes. The visible corner should scale to a 20-unit radius, with its tangent point 20 units from the mapped vertex. The refitter samples the bare square and copies the original 10-unit corner spec back, leaving a visible discrepancy well above the default 0.5 tolerance. The pin mesher resolves these same corners before building its fill.
- evidence: read
- severity: medium
- size: design
- cause: fit samples omit resolved corner geometry
- confidence: sure

## A projective pole on the source path reaches the refitter as nonfinite coordinates
- where: packages/geom/src/warp/pathWarp.ts:98 (pathWarpMap)
- scenario: Lay a perspective warp over a unit box with corners (0,0), (1,0), (0.75,1), (0.25,1), and apply it to an open segment from (0.5,−1) to (0.5,0). The homography has denominator 1+v, so the mapped starting anchor has nonfinite coordinates even though the quad passes the convexity check. The path-level API should handle a source crossing the pole explicitly instead of feeding the refitter an invalid endpoint.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/quad.ts
- size: design
- cause: convexity check covers only the reference square
- confidence: sure

## A factored ARAP solver mixes old and new rest coordinates when the input buffer is reused
- where: packages/geom/src/warp/arap.ts:157 (createArapSolver)
- scenario: Factor a mesh with two disconnected triangles and a single pin on each. Reuse its mutable vertex buffer to construct a translated mesh for another solver, then solve the original rig with its original targets. Each original pin now misses its target by the translation applied to the input buffer. The first rig should use the same rest positions it captured when factored, or expose a borrowed immutable input contract. Pieces with two pins already use captured rest geometry.
- evidence: read
- severity: low
- size: function
- cause: carried pieces read live coordinates against captured pin positions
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

<!-- done: 5 findings, files read: 18 -->
