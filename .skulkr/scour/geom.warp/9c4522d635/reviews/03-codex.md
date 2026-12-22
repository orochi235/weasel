## Nearby interior pins miss their targets
- where: packages/geom/src/warp/pinWarpMesh.ts:116 (placePin)
- scenario: In a 100 by 100 square, hold an interior pin at (50,50) and drag one at (50,1) horizontally. The latter is inside the fill but falls inside the default 1.25-unit snap band, so it constrains a boundary vertex instead of its own location. The mapped point at the pin is unconstrained despite the documented exact interior placement.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/pinWarp.ts
- size: function
- cause: interior pins are routed through boundary snapping
- confidence: sure

## Large self-crossing even-odd fills can disappear from the pin mesh
- where: packages/geom/src/warp/pinWarpMesh.ts:53 (ringsOf)
- scenario: Build a closed even-odd bow tie and subdivide each of its four straight sides into 300 equal line segments. The renderer fills the two lobes by parity. The crossing rules out the simple-ring path and the edge count exceeds the resolver's work cap. The fallback passes the self-crossing contour straight to nesting, and the two lobes' signed areas cancel, so regionsOf skips the ring and the warp translates by its first pin instead of deforming the filled lobes.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/crossings.ts
- size: design
- cause: unresolved crossing contours are treated as simple rings
- confidence: likely

## A closed cubic loop with one anchor disappears under an identity warp
- where: packages/geom/src/warp/warpPath.ts:49 (warpSubpath)
- scenario: Warp M 0 0 C 100 0 0 100 0 0 Z with the identity map. pathToAnchors folds the closing cubic into one anchor carrying both handles. warpSubpath treats the subpath as having zero segments and returns just the mapped anchor, so serialization produces M 0 0 Z and loses the entire loop.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/warpPath.ts
- size: function
- cause: segment counting omits closed one-anchor curves
- confidence: sure

## Inspecting a pin solve exposes the live cached rig to mutation
- where: packages/geom/src/warp/pinWarp.ts:107 (pinWarpSolve)
- scenario: Get a solve for a two-pin square and subtract the first vertex from every rest coordinate in the returned mesh to display it in a local preview. A subsequent solve or map for the same source and pin positions reuses that mesh, while the factorization and lookup bounds still describe its previous coordinates. The local preview edit changes later warps and can even make a previously cached point map differently from a fresh lookup.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/pinWarp.ts
- size: line
- cause: public result aliases the cached mutable mesh arrays
- confidence: sure

## The pin map jumps between independently moving pieces outside the fill
- where: packages/geom/src/warp/meshMap.ts:90 (meshLocator)
- scenario: Take a path with two disjoint squares separated horizontally by a gap. Put one pin in each and translate only the right square up by 20. Sample the map across the middle of the gap. The locator switches from a triangle of the left square to one of the right square at the equidistant line. Each interpolant extends its own square's translation exactly, so the returned y jumps by 20 across an arbitrarily short step. An open stroke crossing the gap in the same path can acquire a sharp jump when refitted.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/pinWarp.ts, packages/geom/src/warp/cloughTocher.ts
- size: design
- cause: nearest-triangle extrapolants are switched without a continuous extension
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
