## Knife keeps a backtracked spur in both pieces' boundaries
- where: packages/geom/src/booleans/cutPolyline.ts:75 (firstReturn)
- scenario: Cut the rectangle [0,10] × [0,10] with (-1,5) → (6,5) → (3,5) → (3,11). The cut traverses x=3 to x=6 twice in opposite directions before turning upward at x=3. Both exported pieces contain that retraced spur, which can reappear when the pieces are stroked. The separating spine should turn at (3,5) without the spur.
- evidence: read
- severity: medium
- size: function
- cause: the return search excludes the immediately preceding segment even for collinear backtracking
- confidence: sure

## Curved merge requests keys for hidden inputs
- where: packages/geom/src/booleans/curvePieces.ts:41 (curveMerge)
- scenario: Merge two identical circles and supply a key callback that records which source indices it receives. The curved route requests indices 0 and 1, even though only 1 survives trim. Replacing the circles with identical rectangles sends only 1 through the callback. The documented trim-then-merge operation should request keys for the visible sources in either case.
- evidence: read
- severity: low
- size: function
- cause: group assignment iterates all operands instead of the visible indices
- confidence: sure

## Mesh junction snapping joins triangles separated by a representable gap
- where: packages/geom/src/booleans/meshJunctions.ts:89 (junctionRings)
- scenario: Use Float32 vertices for triangles (1000000,0),(1000010,0),(1000000,-10) and (1000005,0.0625),(1000004,2),(1000006,2). The second tip is above the first triangle with a real gap. The first triangle's horizontal edge accepts the tip because its tolerance is 0.09375 and inserts it into that ring. The union then closes the gap at the tip and adds area above y=0 that neither source triangle covers.
- evidence: read
- severity: medium
- size: design
- cause: the junction heuristic treats any nearby vertex as evidence of shared topology
- confidence: sure

## Scissors can miss a cut joint next to a crossing on the preceding curve
- where: packages/geom/src/booleans/cutCrossings.ts:179 (probe)
- scenario: Snip the open path M -10 1 Q -5 -0.000025 0 0 L 1 1 with (-20,0) → (0,0) → (2,0). The quadratic crosses y=0 shortly before its endpoint, runs below the cut, and the line leaves above it. There should be two snips. The backward probe for the joint at (0,0) checks events on the line segment, then jumps to t=0.9999 on the quadratic, beyond its earlier crossing at approximately t=0.99995. Both probes then read above the cut and the second snip disappears.
- evidence: read
- severity: medium
- size: function
- cause: the probe bounds its step using events from the starting segment even when it samples a neighboring segment
- confidence: sure

## Knife cuts out a loop that crosses a chord at its sampled vertices
- where: packages/geom/src/booleans/cutPolyline.ts:191 (polylinesCross)
- scenario: Cut [0,10] × [0,10] with (-1,5) → (2,5) → (8,5) → (11,5) → (11,9) → (8,9) → (8,2) → (2,2) → (2,8) → (8,9). The first stretch divides the rectangle at y=5. The second stretch draws a loop across that division at (2,5) and (8,5), both vertices of the chord. The crossing filter rejects endpoint intersections, so the loop is accepted and assigned to the upper piece based on the midpoint of its first edge, even though it extends into the lower piece. The documented chord-through-loop rule should leave the loop uncut.
- evidence: read
- severity: medium
- size: function
- cause: only segment-interior intersections qualify even when a polyline passes through the other at a vertex
- confidence: sure

## Files read

packages/geom/src/booleans/curvePieces.ts
packages/geom/src/booleans/curveShapes.fixtures.ts
packages/geom/src/booleans/curveTrace.ts
packages/geom/src/booleans/cutCrossings.ts
packages/geom/src/booleans/cutLoops.ts
packages/geom/src/booleans/cutPolyline.ts
packages/geom/src/booleans/cutRegions.ts
packages/geom/src/booleans/edgeCrossings.ts
packages/geom/src/booleans/faceArrangement.bench.ts
packages/geom/src/booleans/faceCycles.ts
packages/geom/src/booleans/glyphCell.fixture.ts
packages/geom/src/booleans/index.ts
packages/geom/src/booleans/meshJunctions.ts
packages/geom/src/booleans/meshOutline.ts
packages/geom/src/booleans/ops.ts
packages/geom/src/booleans/ringFill.ts
packages/geom/src/booleans/ringsToPath.ts
packages/geom/src/booleans/snipAtCrossings.ts
packages/geom/src/booleans/splitBySegment.ts
packages/geom/src/booleans/trianglesToPath.ts
packages/geom/src/booleans/vertexFans.ts

<!-- done: 5 findings, files read: 21 -->
