## A knife loop that returns to its entry point duplicates the original fill
- where: packages/geom/src/booleans/splitBySegment.ts:114 (knife)
- scenario: Cut the square from (0,0) to (10,10) with (-2,5) → (0,5) → (3,3) → (3,7) → (0,5) → (-1,5). The entry and exit are separate visits to one boundary station. Removing the triangle leaves an empty spine, which the knife still registers as a chord. Both arcs between the equal boundary stations walk the whole square. The two resulting square contours cover the same fill, so the pieces overlap. The triangle and the remaining square should partition the input once.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/cutLoops.ts
- size: function
- cause: empty chord between equal contour stations
- confidence: sure

## A knife loop sharing an outer edge moves the outer contour into the cutout
- where: packages/geom/src/booleans/cutPolyline.ts:205 (cutOutLoops)
- scenario: In the square from (0,0) to (10,10), cut with the closed triangle (2,0) → (8,0) → (5,4) → (2,0). The loop is accepted because its two sloped edges are inside the fill. The square's first edge midpoint (5,0) lies on the triangle base and the ray cast counts it as inside. The code moves the entire square into the triangular piece and leaves a lone reversed triangle as the remainder. The two pieces should cover the triangle and the square outside it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a contour midpoint on a shared edge is treated as containment
- confidence: sure

## Snipping duplicated cubic paths cuts them at an invented crossing
- where: packages/geom/src/booleans/snipAtCrossings.ts:38 (snipPathsAtCrossingsTracked)
- scenario: Duplicate the open path M0 0 C3 3 7 -3 10 0 and snip the two copies with flattenTolerance 4. Each cutting copy flattens to the horizontal chord, which crosses the exact target at (5,0). Both copies are split there even though the two original strokes coincide throughout. A tolerance for locating crossings should leave both unchanged when their outlines coincide.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: intersection of flattened cutter and exact target is accepted without checking the source curves
- confidence: sure

## Junction repair joins separate parallel triangle edges
- where: packages/geom/src/booleans/meshJunctions.ts:125 (junctionRings)
- scenario: Union a Float32 indexed mesh with triangles (0,1024), (10,1024), (5,1019) and (3,1024+d), (7,1024+d), (5,1029), with d = 2^-13. The second base is one representable step above the first. Its endpoints pass the 1.5-ULP tests for insertion, each using the other as its neighbor. The first triangle's base is rerouted along the second base, filling the gap and joining the pieces. The supplied coordinates describe a gap that should survive the union.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/trianglesToPath.ts
- size: design
- cause: a nearby parallel edge qualifies as a shared edge without evidence of a junction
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

<!-- done: 4 findings, files read: 22 -->
