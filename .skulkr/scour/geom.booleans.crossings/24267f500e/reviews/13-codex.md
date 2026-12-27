## A knife loop that shares the outer edge can move the entire outer contour into the extracted piece
- where: packages/geom/src/booleans/cutPolyline.ts:206 (cutOutLoops)
- scenario: On a square from (0,0) to (10,10) whose first edge runs from (0,0) to (10,0), close a triangular cut through (2,0), (8,0), and (5,5). The two ends of the shared stretch are touches and the triangle qualifies as an interior loop. The outer contour's first-edge midpoint (5,0) passes the triangle's ray-cast test, so the square is assigned to the extracted triangle. The surrounding piece is left with just the reversed triangle, and the extracted piece also fills the triangle. The pieces should cover disjoint portions of the square, separated by the two interior knife edges.
- evidence: read
- severity: medium
- size: function
- cause: containment decided by a probe on a shared edge
- confidence: sure

## A slit whose edge is longest prevents a separate interior loop from cutting
- where: packages/geom/src/booleans/splitBySegment.ts:84 (splitPathByPolyline)
- scenario: Use a 100-by-100 square with straight edges broken into 10-unit segments and a square hole from (45,45) to (55,55). Cut through (20,20), (30,20), (30,30), (20,20), (-5,20), (-5,50), (48,50). The first part closes an interior triangle and the last part slits from the outside boundary to the hole. The slit is represented by one contour with the 45-unit chord traversed twice. Reorienting that contour probes either side of this longest edge, finds fill on both sides, and drops the contour from the regions offered to cutOutLoops. The triangle is silently ignored. The call should return the triangle and the remainder with its slit.
- evidence: read
- severity: medium
- size: function
- cause: reclassifying an already traced slit as a simple boundary
- confidence: sure

## Mesh junction snapping joins triangles across a representable gap
- where: packages/geom/src/booleans/meshJunctions.ts:124 (junctionRings)
- scenario: In a Float32Array translate both coordinates by 10,000,000 for triangles [(0,0),(100,0),(0,-100)] and [(40,1),(60,1),(50,20)]. The gap is one representable unit. The 1.5-unit edge tolerance and the second triangle's near-parallel lower edge qualify both of its lower vertices as junctions on the first triangle's top edge. The first ring is bent up to the second, filling 60 square units of the gap and turning two disjoint triangles into one connected region. The two input triangles have no shared edge and should retain their original fill.
- evidence: read
- severity: medium
- size: design
- cause: proximity of projected neighbors treated as shared topology
- confidence: sure

## Cut at Crossings places the two paths' cuts several units apart at a shallow intersection
- where: packages/geom/src/booleans/snipAtCrossings.ts:38 (snipPathsAtCrossingsTracked)
- scenario: Cut the quadratic `M0 0 Q50 2 100 0` and a horizontal line at y=0.99 spanning the curve, with the default 0.05 tolerance. The quadratic is cut against the exact line at x≈45 and 55. The line is cut against the flattened quadratic at x≈48 and 52. The two paths get different endpoints at each crossing, and the cuts on the line are about 3 units from the crossing despite the documented 0.05. The flattening's perpendicular error bound does not bound the position of a shallow intersection along the stroke.
- evidence: read
- severity: medium
- size: design
- cause: independent approximate intersections with no shared crossing refinement
- confidence: sure

## A large arrangement of disjoint inputs allocates quadratic winding storage
- where: packages/geom/src/booleans/faceCycles.ts:89 (cycleWindings)
- scenario: Give pathFaceArrangement 25,000 separate unit rectangles laid out in a grid with gaps, as in an imported tiled drawing. The first arrangement has two cycles per rectangle, so it allocates 1.25 billion Int32 entries for windings, about 5 GB, before writing any result. Every interior cycle has one source and every outside cycle has none. This can exhaust memory on an ordinary machine despite having no intersections and a small winding result per face, contrary to the scaling documented by pathFaceArrangement.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/curveFaces.ts
- size: design
- cause: dense winding vector per cycle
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
