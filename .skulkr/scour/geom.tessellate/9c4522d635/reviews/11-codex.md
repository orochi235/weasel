## Resolving a contact can make a column of disjoint shapes quadratic
- where: packages/geom/src/tessellate/sweep.ts:27 (forEachCrossing)
- scenario: Build a compound map like the benchmark's, with all rectangular regions in one column and one additional region touching the first. One contact sends the whole nonzero path through the resolver. Every region shares the same x interval with every other, so the inner loop visits quadratically many pairs and rejects them by y one at a time, even though almost all regions are spatially disjoint.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/nearPairs.ts
- size: function
- cause: crossing broad phase prunes on one axis
- confidence: sure

## The even-odd work gate counts duplicate edges the resolver would discard
- where: packages/geom/src/tessellate/crossings.ts:58 (resolveEvenOdd)
- scenario: Set even-odd fill on 1,000 coincident rectangles, as in the benchmark's stacked outline. The gate counts all 4,000 edges and forces a 2,000-triangle stencil fan for a fill that cancels entirely. The resolver aggregates them into four edges with even counts, which would produce an empty mesh within the work budget.
- evidence: read
- severity: low
- fix:
- size: function
- cause: work estimated before edge coalescing
- confidence: sure

## A repeated closing anchor loses one of its two fill colors
- where: packages/geom/src/tessellate/tessellate.ts:197 (tessellateNonzero)
- scenario: Tessellate `M0 0 L10 0 L10 10 L0 0 Z` with distinct first and last anchor colors. The zero-length Z edge is skipped by contact detection, so this takes the simple earcut path. The triangle references one vertex at (0,0), with one anchor sample, so the incoming and outgoing sides both use the same endpoint color. Each side should use its own authored anchor, as the junction path already does for coincident corners with different incoming and outgoing samples.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/junctions.ts
- size: design
- cause: simple contours omit incoming samples at repeated points
- confidence: sure

## The resolver collapses authored thin rectangles to zero area
- where: packages/geom/src/tessellate/outlineEdges.ts:136 (weld)
- scenario: Tessellate a path built from the rectangular outline spanning (0,0) to (100000,0.00005). Its tolerance is 0.0001, so contact detection sends it to the resolver and welding collapses each of its vertical sides. Its horizontal sides become coincident with opposite directions and boundary extraction removes the rectangle. A RectPath with the same dimensions still emits two triangles with positive area, and the height is representable in the polygon mesh's vertex format.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/boundary.ts, packages/geom/src/tessellate/crossings.ts
- size: design
- cause: contour-wide tolerance welds distinct authored endpoints
- confidence: sure

## Disjoint collinear segments can be reported as touching
- where: packages/geom/src/tessellate/evenOdd.ts:146 (properCross)
- scenario: Put two width-10 rectangles on the same baseline with a horizontal gap of 1.5e-8. Each contour tolerance is about 1e-8, so their endpoint distances exceed the contact tolerance, but their expanded boxes overlap. The facing collinear baseline edges then have four zero orientations and properCross reports a crossing. In a compound even-odd path with more than 1,024 otherwise disjoint edges, that single false contact can force stencil fallback instead of direct triangulation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inclusive orientation test accepts disjoint collinear intervals
- confidence: sure

## Files read

packages/geom/src/tessellate/anchorParams.ts
packages/geom/src/tessellate/atCurve.ts
packages/geom/src/tessellate/boundary.ts
packages/geom/src/tessellate/crossings.ts
packages/geom/src/tessellate/evenOdd.ts
packages/geom/src/tessellate/index.ts
packages/geom/src/tessellate/junctions.ts
packages/geom/src/tessellate/mesh.ts
packages/geom/src/tessellate/nearPairs.ts
packages/geom/src/tessellate/nesting.ts
packages/geom/src/tessellate/outlineEdges.ts
packages/geom/src/tessellate/polyline.ts
packages/geom/src/tessellate/sweep.ts
packages/geom/src/tessellate/tessellate.bench.ts
packages/geom/src/tessellate/tessellate.ts
packages/geom/src/tessellate/trim.ts
<!-- done: 5 findings, files read: 16 -->
