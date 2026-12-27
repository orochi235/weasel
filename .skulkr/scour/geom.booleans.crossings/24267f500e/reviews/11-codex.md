## Knife assigns the original outside boundary to a loop that shares its edge
- where: packages/geom/src/booleans/cutPolyline.ts:205 (cutOutLoops)
- scenario: Cut the rectangle (0,0)–(100,100) with the closed rectangle (25,0)–(75,20), starting at (25,0). The cutter runs along part of the original top edge and encloses a strip of the fill. The original contour's first-edge midpoint (50,0) is on that shared edge. The parity probe counts it as inside the smaller rectangle, so the extracted piece contains both positive outer contours and the remainder contains only the reversed cutter. The two pieces should partition the original fill.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/splitBySegment.ts, packages/geom/src/booleans/cutPolyline.ts
- size: design
- cause: containment inferred from a probe on a shared boundary
- confidence: sure

## Knife assigns a hole touching the chord to the piece on the opposite side
- where: packages/geom/src/booleans/cutRegions.ts:13 (assembleRegions)
- scenario: Cut the square (0,0)–(100,100) at y=60 from x=-10 to x=110. Give it a clockwise hole starting with (40,60)→(60,60) and continuing to (60,40)→(40,40). The hole touches the cut without crossing it. Its first-edge midpoint (50,60) lies on both traced pieces. The winding ray's convention at a horizontal boundary chooses the piece extending toward y=100. The hole belongs to the piece extending toward y=0, and both outputs currently fill its interior under nonzero winding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: boundary winding used as a hole containment test
- confidence: sure

## Snipping at multiple crossings can lose a cut after an earlier split
- where: packages/geom/src/booleans/snipAtCrossings.ts:43 (snipPathsAtCrossingsTracked)
- scenario: Snip the target (-2,-2)→(-2,0)→(2,0)→(2,2) against the vertical line x=0 from y=-3 to y=3 and the horizontal line y=0 from x=-3 to x=3. Applying the horizontal cutter first snips the target at (2,0), where it leaves the shared run on the opposite side. Applying the vertical cutter first splits that run at (0,0), so the second cutter sees a piece that begins on its line and cannot see the original approach from below. The target gets two pieces in one order and three in the other.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/splitBySegment.ts, packages/geom/src/booleans/snipTracked.ts
- size: design
- cause: crossing classification uses fragments from earlier cutters
- confidence: sure

## Scissors miss a cubic crossing with a stationary normal component
- where: packages/geom/src/booleans/cutCrossings.ts:225 (localSign)
- scenario: Snip the cubic with points (0,-1), (1,2), (2,-4), (3,8) along (0.5,0)→(1.5,0). Its y coordinate is (3t−1)³, so it crosses at t=1/3 with both first and second y derivatives zero. The root finder supplies the stationary crossing, but the second derivative interpolation at the floating-point parameter rounds away from zero. Its even order then supplies the same sign in both directions and the crossing is dropped.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exact zero test on derivatives evaluated at a rounded root
- confidence: likely

## Mesh union closes a real gap between parallel triangle edges
- where: packages/geom/src/booleans/meshJunctions.ts:125 (junctionRings)
- scenario: Union two Float32 triangles at y near 1,000,000. Give the lower triangle an upper edge from (0,1000000) to (10,1000000) and an apex at (5,999995). Give the upper triangle a lower edge from (3,1000000.0625) to (7,1000000.0625) and an apex at (5,1000005). The edges are one float32 step apart, and both upper-triangle endpoints pass the 1.5-step proximity test and each other's neighbor test. The lower triangle is extended up to them and the newly shared edge cancels. The input triangles are disjoint and the space between them should remain unfilled.
- evidence: read
- severity: low
- fix:
- size: design
- cause: proximity and parallel adjacency treated as evidence of a shared edge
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
packages/geom/src/booleans/snipTracked.ts
packages/geom/src/booleans/splitBySegment.ts
packages/geom/src/booleans/trianglesToPath.ts
packages/geom/src/booleans/vertexFans.ts

<!-- done: 5 findings, files read: 22 -->
