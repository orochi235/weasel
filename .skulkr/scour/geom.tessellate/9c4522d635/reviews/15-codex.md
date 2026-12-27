## A contact cuts the boundary in one place and measures winding against another
- where: packages/geom/src/tessellate/boundary.ts:23 (boundaryPieces)
- scenario: Put a triangle below a 100-by-100 square with its tip at (1, -0.00000005), within the square's contact tolerance of its edge from (0, 0) to (100, 0). The resolver uses the tip as a cut point. The first resulting piece tilts enough that the old edge's far endpoint is about 0.000005 from its line. The old edge therefore contributes nothing to `along`, and the piece is dropped even though it separates fill from exterior. The square boundary fails to close and even-odd tessellation falls back to stencil for seven edges. In a nonzero path that also contains two overlapping rectangles elsewhere, the same missing piece forces the resolver to discard those rectangles' resolved union and triangulate their overlap twice.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/outlineEdges.ts
- size: design
- cause: winding uses unsplit edges after cuts change boundary geometry
- confidence: sure

## Disjoint collinear edges can force an even-odd fill onto the stencil path
- where: packages/geom/src/tessellate/evenOdd.ts:146 (properCross)
- scenario: Begin an even-odd compound path with two 100-unit squares on the same baseline, the first ending at x = 0 and the second starting at x = 0.00000015, then add 255 disjoint squares elsewhere. The bottom-edge boxes overlap after both are grown by 0.0000001, but neither edge is within the allowed 0.0000001 distance of the other. The four zero orientations still report a crossing. The 1,028-edge path then exceeds the resolver budget and uses stencil, even though its independent rings can all be triangulated directly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the crossing predicate treats zero orientations as a proper crossing
- confidence: sure

## A single touching region can make a narrow map quadratic to tessellate
- where: packages/geom/src/tessellate/sweep.ts:28 (forEachCrossing)
- scenario: Arrange the benchmark's 10,000 disjoint map rectangles in one column, keeping the additional rectangle that shares an edge with the first one. That one contact sends the whole nonzero path through the resolver. The crossing sweep scans roughly 450 million pairs from the three edges per rectangle with the same minimum x, even though almost every pair is separated on y and cannot cross. Its callback and early-stop check are reached only for crossings.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/outlineEdges.ts, packages/geom/src/tessellate/nearPairs.ts
- size: function
- cause: the crossing sweep prunes on one axis only
- confidence: sure

## A repeated closing point loses one authored anchor color
- where: packages/geom/src/tessellate/tessellate.ts:197 (tessellateNonzero)
- scenario: Fill `M0 0 L10 0 L10 10 L0 10 L0 0 Z` with different per-anchor colors on the opening M and the final L. The contact preflight ignores the zero-length edge from L back to M. Earcut collapses the coincident endpoints, and the fast path has no arriving sample for `splitJunctions`. Both incident sides use the same color at the seam even though the original edges start and end at different authored anchors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: triangulation collapses closing duplicates before recording their separate edge samples
- confidence: sure

## A move-only subpath can force an otherwise simple even-odd fill onto the stencil path
- where: packages/geom/src/tessellate/evenOdd.ts:18 (evenOddRings)
- scenario: Build an even-odd path containing 257 disjoint rectangles and a final moveTo with no following drawing command, with open subpaths enabled for fill. The move contributes a zero-area ring and no edges. Rejecting every zero-area ring sends the whole path into the resolver, which falls back to stencil because the rectangles alone have 1,028 edges. Removing the trailing move produces the same fill with a direct triangle mesh.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero-area rings are rejected even after contact detection succeeds
- confidence: sure

## A trim snaps to an anchor only from one side
- where: packages/geom/src/tessellate/trim.ts:155 (cutBetween)
- scenario: Trim the head of the polyline (0, 0) → (1, 2) → (11, 2) by the first edge's length stored in a Float32Array. Float32 rounds sqrt(5) upward, so the sampler chooses the outgoing edge and the snap check tests (11, 2). The returned cut begins just beyond (1, 2), with interpolated anchor parameters and the rounded start length. The documented rounding rule says the cut begins on (1, 2) with its exact anchor and cumulative length. The tail has the mirrored one-sided check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the snap check only inspects the neighbor on the retained side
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

<!-- done: 6 findings, files read: 16 -->
