## Converting overlapping polygons can erase their overlap
- where: packages/geom/src/booleans/adapter.ts:298 (multiPolygonToPathAbout)
- scenario: Pass two closed square shells to the exported multiPolygonToPath, one tracing (0,0), (10,0), (10,10), (0,10) and the other tracing (5,0), (5,10), (15,10), (15,0). Both are ordinary polygon-clipping input rings, whose polygon coverage is unioned. The converter preserves both shell directions and writes one nonzero path. Its winding in the overlapping strip is zero, leaving a hole through the combined fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: each polygon's shell keeps its input winding
- confidence: sure

## The knife can discard both boundaries of a thin frame
- where: packages/geom/src/booleans/contours.ts:168 (orientBoundaries)
- scenario: Use splitPathBySegment on an evenodd square frame with outer bounds (0,0)–(1000,1000) and an inset of 0.001 on all four sides. A horizontal cut through y=500 from x=-1 to x=1001 crosses both frame walls. The probe distance is about 0.001414, exceeding the wall thickness. For each ring one probe is outside the outer square and the other is inside the hole. Both rings are discarded and the split returns null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global probe distance exceeds local boundary separation
- confidence: sure

## A distant operand can make a curved union silently drop a square
- where: packages/geom/src/booleans/curveEdges.ts:186 (cutEdges)
- scenario: Union a rounded shape about 10 units wide near x=0 with a plain square of side 0.25 near x=500000. The global snap radius is about 0.5, larger than the square's diagonal. The four vertices acquire the same ID and each line contributes no edge. The rounded shape's edges still classify and trace successfully, so pathUnion returns only that shape with no fallback. The square has ordinary representable coordinates and should remain a separate filled component.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/curveBoolean.ts
- size: design
- cause: global vertex snap can erase whole components without declining the curved cut
- confidence: sure

## A stationary cubic crossing is mistaken for a touch by the snip tool
- where: packages/geom/src/booleans/contourSegments.ts:127 (signChanges)
- scenario: Snip the open cubic M0,-27 C0.25,9 0.75,-3 1,1 along the segment (0,0)–(1,0). Its y coordinate is (4t−3)^3, so the cut should return two runs at t=0.75. The derivative has a repeated zero there and the neighboring intervals with a zero endpoint are skipped. The fallback evaluates the Bernstein sum at t=0.75±0.0000001, where cancellation makes both computed values positive. No crossing is emitted and snipPathByPolyline returns null.
- evidence: read
- severity: low
- fix:
- size: function
- cause: signs at a stationary root are inferred from cancellation-prone fixed-offset samples
- confidence: sure

## The face arrangement drops small standalone faces when another input is far away
- where: packages/geom/src/booleans/curveFaces.ts:260 (contourFaces)
- scenario: Call pathFaceArrangement with a 10×10 rectangle at the origin and a 0.25×0.25 rectangle at (500000,0). The arrangement keeps the small rectangle's four edges because its vertex tolerance is about 0.0005. The small face's area is 0.0625, below the global minimum of about 0.25, so it is discarded along with its outside adjacency. Both faces and both outside adjacencies should be returned. Straight edges make this independent of curve flattening.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sliver threshold uses total input span across disconnected components
- confidence: sure

## Files read

packages/geom/src/booleans/adapter.ts
packages/geom/src/booleans/arrangement.ts
packages/geom/src/booleans/clipper.ts
packages/geom/src/booleans/contourSegments.ts
packages/geom/src/booleans/contours.ts
packages/geom/src/booleans/coverageBoundary.ts
packages/geom/src/booleans/crossingPolish.ts
packages/geom/src/booleans/curveBoolean.ts
packages/geom/src/booleans/curveClassify.ts
packages/geom/src/booleans/curveEdges.ts
packages/geom/src/booleans/curveFaces.ts
packages/geom/src/booleans/curveOverlap.ts

<!-- done: 5 findings, files read: 12 -->
