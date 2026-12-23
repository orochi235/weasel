## Rebuilt fill boundaries use the wrong anchor colors at intersections
- where: packages/geom/src/tessellate/crossings.ts:312 (chainLoops)
- scenario: Draw two overlapping rectangles in one nonzero path with vertex colors, one red and the other blue. At a point where the union boundary switches from a red edge to a blue edge, the cuts carry both anchor samples. The loop emits only the outgoing piece's sample, so the red edge arriving there interpolates toward blue even though both of its authored anchors are red. Both incident edges need their own provenance at the intersection.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/tessellate.ts
- size: design
- cause: one anchor sample per geometric junction
- confidence: sure

## A single touching pair sends the entire nonzero compound path through quadratic boundary classification
- where: packages/geom/src/tessellate/crossings.ts:52 (nonzeroContours)
- scenario: Tessellate a compound map or vector illustration with 10,000 four-edge regions and two regions sharing an edge. The contact sends all 40,000 edges through the resolver. Even the isolated rectangles each issue a whole-path winding scan for every edge, producing about 1.6 billion edge visits and stalling a synchronous draw. Isolated regions should not pay for resolving the contacting regions.
- evidence: read
- severity: medium
- size: design
- cause: global fallback with a full winding scan per piece
- confidence: sure

## Corner expansion can translate a fill when it creates an origin
- where: packages/geom/src/tessellate/tessellate.ts:31 (tessellate)
- scenario: Use the documented PathBuilder.setOrigin(0, 0) to author a polygon around (20000, 0), add a rounded corner, and tessellate it. Corner expansion's builder auto-selects a nearby origin and emits small relative coordinates. Tessellation copies only the input path's absent origin, so the returned mesh draws near (0, 0) instead of near (20000, 0).
- evidence: read
- severity: medium
- size: line
- cause: mesh origin taken from the input instead of the flattened geometry
- confidence: sure

## Curve placement can switch to an earlier segment when flattening drops a closing loop
- where: packages/geom/src/tessellate/atCurve.ts:29 (polylineAtCurve)
- scenario: Build M0 0 L10 0 L0 0 Q0 4 0 0 Z. The default pathLengthTable flattening subdivides the quadratic and retains it as segment 2. A polyline flattened at tolerance 5 emits only the quadratic endpoint and drops both trailing copies of (0, 0). Asking polylineAtCurve for segment 2 at t=0.5 on that flattening clamps to segment 1 and returns (5, 0) instead of the curve point (0, 2). The documented windowPolylines use accepts different flattenings of the same path.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/polyline.ts
- size: design
- cause: positional segment lookup after removing authored anchors
- confidence: sure

## The stencil flag contract omits fallback when a boundary cannot be closed
- where: packages/geom/src/tessellate/mesh.ts:6 (Mesh.requiresStencil)
- scenario: A mesh consumer sizing work from the documented flag reads it as an indication that the outline exceeded MAX_EVENODD_RESOLVE_WORK. An even-odd resolve can also return null within budget when chainLoops cannot close a boundary. The returned mesh then sets the same flag. The contract should describe the stencil requirement for both fallback paths.
- evidence: read
- severity: low
- size: line
- cause: documentation describes only the budget fallback
- confidence: sure

## Files read

packages/geom/src/tessellate/anchorParams.ts
packages/geom/src/tessellate/atCurve.ts
packages/geom/src/tessellate/crossings.ts
packages/geom/src/tessellate/evenOdd.ts
packages/geom/src/tessellate/index.ts
packages/geom/src/tessellate/mesh.ts
packages/geom/src/tessellate/nearPairs.ts
packages/geom/src/tessellate/nesting.ts
packages/geom/src/tessellate/polyline.ts
packages/geom/src/tessellate/sweep.ts
packages/geom/src/tessellate/tessellate.ts
packages/geom/src/tessellate/trim.ts

<!-- done: 5 findings, files read: 12 -->
