## Nearby boundary pins collapse onto one constraint
- where: packages/geom/src/warp/pinWarpMesh.ts:134 (placePin)
- scenario: On a 100 × 100 square at the default density, place pins at (0,0) and (1,0), then hold the first and drag the second 10 units right. Both pins use the corner vertex because the snap radius is 1.25. The corner moves 5 units as the drags are averaged, even though the two distinct outline points should get separate constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/pinWarp.ts
- size: function
- cause: radius-based merging of distinct boundary projections
- confidence: sure

## The rig keeps using the old default open-fill rule
- where: packages/geom/src/warp/pinWarp.ts:39 (ensureRig)
- scenario: Warp an unclosed triangle with two moving pins and no explicit openFill while the default is close. Call setDefaultOpenFill('none') and make a new warp map for the same path and pin locations. The cached rig still deforms a filled triangle. A fresh rig under the new rule has no filled triangles and uses the first pin's translation.
- evidence: read
- severity: medium
- size: line
- cause: rig key omits effective open-fill rule
- confidence: sure

## The exterior pin warp jumps across the gap between independently moved components
- where: packages/geom/src/warp/meshMap.ts:100 (meshLocator)
- scenario: Put one held pin in a rectangle spanning x=0 to 10 and one pin dragged 10 units right in another spanning x=20 to 30, at the same vertical extent. Points approaching x=15 from either side at mid-height approach warped x=15 and x=25 respectively. Each component has a different rigid translation, and the selected triangle switches abruptly at the midpoint. An open subpath excluded from the fill and crossing that gap will be refitted across the jump.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/cloughTocher.ts, packages/geom/src/warp/pinWarp.ts
- size: design
- cause: hard nearest-component selection for exterior extrapolation
- confidence: sure

## Inverting a collapsed warp can stall while the target remains reachable
- where: packages/geom/src/warp/pinWarp.ts:160 (unwarpPoint)
- scenario: Collapse a free plane quad onto a vertical line with its top-left and bottom-left at (0,0) and both right corners at (0,100), over a 100 × 100 box. The map becomes (x,y) → (0,x). For target (0,50) the default guess maps to (0,0). The singular fallback changes only y, so every halved step has the same miss and the function returns (0,50) instead of an inverse with x=50.
- evidence: read
- severity: low
- size: function
- cause: singular fallback uses output residual as input direction
- confidence: sure

## Warp refitting reapplies corner cuts in output units
- where: packages/geom/src/warp/warpPath.ts:74 (warpSubpath)
- scenario: Double a rounded rectangle with a radius-10 corner using a plane warp. The code maps the bare anchors and copies the radius-10 spec, so the rendered corner still cuts 10 units off each edge. The warped source outline cuts 20 units off, far beyond the default refit tolerance. Pin warps also build their mesh from the resolved outline while the refit samples the bare outline.
- evidence: read
- severity: medium
- size: design
- cause: refit samples bare anchors and copies geometric corner specs after mapping
- confidence: sure

## A fold-free solved mesh can gain a backward edge in the smooth map
- where: packages/geom/src/warp/cloughTocher.ts:51 (vertexDerivatives)
- scenario: Triangulate two adjacent unit squares, x in [0,1] and [1,2], then map the three vertex columns to x=0, 1 and 21 while keeping their y coordinates. Every triangle retains positive area. Along the left square's bottom edge the cubic has endpoint x-slopes 1 and at least 22/3, since the common vertex averages at least one right-square triangle with slope 20 and at most two left-square triangles with slope 1. Its x-derivative at the midpoint is 1.5 minus one quarter of the sum of those slopes, which is negative. The smooth warp thus runs backward even though the mesh the solver checked does not.
- evidence: read
- severity: medium
- size: design
- cause: unrestricted area-weighted tangents can overshoot the deformed edges
- confidence: sure

## The warp entry requires earcut for callers that only use quad or cloth maps
- where: packages/geom/src/warp/index.ts:10 (warp entry)
- scenario: A native ESM consumer omits the optional earcut peer and imports bilinearQuad from @weasel-js/geom/warp. Loading the entry resolves pinWarpMesh's static earcut import and fails before the consumer can use the quad map.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/pinWarpMesh.ts, packages/geom/src/warp/pathWarp.ts, packages/geom/package.json
- size: design
- cause: public entry eagerly links exports that require the optional peer
- confidence: sure

## A dense even-odd bow tie loses its filled lobes in the mesh
- where: packages/geom/src/warp/pinWarpMesh.ts:56 (ringsOf)
- scenario: Build an even-odd bow tie with 300 collinear segments per side and put pins in its two lobes. The crossing resolver exceeds its work cap at 1,200 edges. Nesting the unresolved ring sees zero signed area for the two equal lobes together, and regionsOf discards it. The pin warp uses the first pin's translation for the whole path.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/crossings.ts
- size: design
- cause: unresolved self-crossings are passed to simple-ring nesting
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
