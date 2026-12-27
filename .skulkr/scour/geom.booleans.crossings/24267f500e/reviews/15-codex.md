## A knife chord that touches the outline can return disconnected regions as one piece
- where: packages/geom/src/booleans/splitBySegment.ts:109 (knife)
- scenario: Cut the rectangle from (0,0) to (10,10) along (-1,3) → (5,0) → (11,3). The two boundary crossings become one chord and the contact at (5,0) lies inside that chord. Tracing returns two paths, one containing both lower wedges joined only at their tips. The documented connected pieces are the upper region and the two separate wedges.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/cutCrossings.ts, packages/geom/src/booleans/cutLoops.ts
- size: design
- cause: knife topology uses only side-changing boundary events
- confidence: sure

## Triangle junction repair can fill a real gap between separate triangles
- where: packages/geom/src/booleans/meshJunctions.ts:122 (junctionRings)
- scenario: Union the triangle (0,1000000), (10,1000000), (0,1000010) with (2,999999.9375), (8,999999.9375), (2,999990). These coordinates are all exactly representable in float32. The horizontal edges are separated by 0.0625, within the 0.09375 junction tolerance. The short edge's endpoints each qualify as sharing the longer edge because the other endpoint is also within the tolerance. Inserting them bends the longer edge down to the short one, joins the triangles, and fills the gap at (5,999999.96875).
- evidence: read
- severity: low
- size: design
- cause: proximity to a parallel edge qualifies as edge adjacency
- confidence: sure

## A knife loop along the outline can put the original fill in both pieces
- where: packages/geom/src/booleans/cutPolyline.ts:205 (cutOutLoops)
- scenario: Cut a rectangle from (0,0) to (10,10) with the closed triangle (2,0) → (8,0) → (5,5) → (2,0). The triangle follows the rectangle's lower edge and otherwise stays inside. The lower edge's midpoint (5,0) passes the triangle's point-in-polygon test, so the whole rectangle contour moves to the triangular piece. The triangle with reversed winding is then the only contour of the remainder, which fills the triangle again. The expected result is the triangle and the rectangle with that triangular notch.
- evidence: read
- severity: medium
- size: design
- cause: a boundary midpoint is used to decide whole-contour containment
- confidence: sure

## Scissors misses a cubic crossing at a stationary inflection
- where: packages/geom/src/booleans/cutCrossings.ts:224 (localSign)
- scenario: Snip the cubic M0,-1 C1,2 2,-4 3,8 with the horizontal segment (-1,0) → (3,0). Its height is (3t − 1)^3, so it crosses at t = 1/3. The root finder supplies that crossing, but the side check recomputes the derivatives and interprets the second derivative's negative rounding residue as meaningful. It assigns the same side before and after the root, so the snip returns null instead of two runs.
- evidence: read
- severity: low
- size: function
- cause: exact zero test on derivatives at a stationary root
- confidence: sure

## Several paths crossing at one point can produce a zero-length snip piece
- where: packages/geom/src/booleans/snipAtCrossings.ts:45 (snipPathsAtCrossingsTracked)
- scenario: Pass the horizontal stroke (0,0) → (10,0) and the two cutters (0,-1) → (1,2) and (0,1) → (1,-2). They cross the horizontal stroke at the same point, x = 1/3. The first snip writes the crossing to float32, rounding up to 0.3333333432674408. The second cutter crosses just inside the first run's rounded endpoint, farther from it in parameter than the endpoint filter permits. The extra sliver rounds to a zero-length path, so the horizontal stroke returns three pieces where it should return two.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/snipTracked.ts, packages/geom/src/booleans/splitBySegment.ts
- size: design
- cause: intermediate snips are rounded and reparsed before subsequent cuts
- confidence: sure

## Ring union can return a single self-touching ring for two point-touching components
- where: packages/geom/src/booleans/ringsToPath.ts:25 (ringsToPath)
- scenario: Union the rings [0,0, 2,0, 2,2, 0,2] and [2,2, 4,2, 4,4, 2,4]. They share only (2,2). The boundary walk starts at (0,0) and takes the last outgoing edge at (2,2), walking around the second square before returning to the first. The successful result writes one M/Z ring that revisits (2,2) instead of two canonical square rings. The same boundary walk is used for point-touching triangle meshes.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/coverageBoundary.ts
- size: function
- cause: arbitrary continuation at a boundary vertex shared by several loops
- confidence: sure

## A distant contour can cause the knife to discard a valid corner piece
- where: packages/geom/src/booleans/splitBySegment.ts:134 (knife)
- scenario: Use one path with 10-by-10 squares at (0,0) and (100000,0). Cut the first square with (-1,1.1) → (1.1,-1). The knife traces a triangle of area 0.005 at (0,0), then drops it because the extent of both contours sets the area cutoff just above 0.01. The same cut preserves the triangle when the distant square is absent. The returned pieces lose fill at (0.02,0.02).
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/contours.ts, packages/geom/src/booleans/cutPolyline.ts
- size: design
- cause: degeneracy cutoff depends on the total spread of unrelated contours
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

<!-- done: 7 findings, files read: 22 -->
