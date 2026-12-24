## Scissors miss a crossing on the extension of a cut segment at a bend
- where: packages/geom/src/booleans/cutCrossings.ts:147 (jointSide)
- scenario: Snip the open path `M 5 0 L 0 0 L -5 5` with the cut `(-10,0) → (0,0) → (0,10)`. The path comes from outside the upper-left wedge and enters it at the bend, so it should split at the origin. The incoming probe along positive x lies on the extension of the horizontal cut segment, but is treated as on the cut. The horizontal line generated no candidate carrying a pre-run side, so the joint crossing is discarded.
- evidence: read
- severity: medium
- size: function
- cause: supporting-line extensions treated as cut rays
- confidence: sure

## Knife accepts an interior loop when a chord crosses through its vertices
- where: packages/geom/src/booleans/cutPolyline.ts:191 (polylinesCross)
- scenario: On a rectangle from (0,0) to (10,10), draw the cut `(5,2) → (7,5) → (5,8) → (3,5) → (5,2) → (5,-1) → (-1,-1) → (-1,5) → (11,5)`. The horizontal chord crosses the diamond through two vertices. Both contacts fail the strict segment-interior test, so the diamond is kept. Cutout assigns the whole diamond to one half of the rectangle using its first edge midpoint, then emits a diamond region overlapping the other half. The chord should split the rectangle and leave the loop uncut.
- evidence: read
- severity: medium
- size: function
- cause: polyline crossing test excludes segment endpoints
- confidence: sure

## Knife leaves a retraced spur in the common boundary of both pieces
- where: packages/geom/src/booleans/cutPolyline.ts:75 (firstReturn)
- scenario: On a rectangle from (0,0) to (10,10), cut along `(-1,5) → (6,5) → (4,5) → (4,11)`. When the cut doubles back to (4,5), the only spine edge is the one just traveled and the return scan skips it. Both returned outlines walk the doubled-back spur from (4,5) to (6,5) and back as part of their cut edge. In the upper piece that spur lies within its fill, so stroking that piece draws a line inside it. The shared boundary should turn at (4,5).
- evidence: read
- severity: medium
- size: function
- cause: return scan skips overlap with the final spine edge
- confidence: sure

## A boundary touch can hide a separate loop drawn wholly inside the fill
- where: packages/geom/src/booleans/cutPolyline.ts:133 (interiorLoops)
- scenario: On the rectangle (0,0)–(10,10), draw `(5,3) → (7,3) → (6,4) → (5,3) → (10,5) → (8,6) → (7,7) → (6,8) → (5,8)`. The triangle closes wholly inside the fill. The later touch at (10,5) is the midpoint of the run and creates no crossing. Its winding is zero because the ray counts only intersections strictly to its right. The whole run is rejected before loop extraction, so Knife returns null instead of cutting out the triangle.
- evidence: read
- severity: medium
- size: function
- cause: one boundary-inclusive sample decides the fill for the entire run
- confidence: sure

## Mesh union bends a triangle toward a nearby disconnected triangle
- where: packages/geom/src/booleans/meshJunctions.ts:77 (junctionRings)
- scenario: In a Float32Array mesh, add (10000000,10000000) to each of these local vertices. One triangle is `(0,0), (100,0), (0,-100)` and the other is `(50,1), (40,20), (60,20)`. All coordinates are stored exactly and the triangles have a one-unit gap at the closest point. The first triangle's horizontal edge admits the other triangle's tip within its 1.5-unit tolerance. Inserting that tip adds a wedge of fill and makes the components touch. The union of the supplied triangles leaves the gap open.
- evidence: read
- severity: low
- size: design
- cause: coordinate-scale proximity substitutes for a shared-edge test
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
