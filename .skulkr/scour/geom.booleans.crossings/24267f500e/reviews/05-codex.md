## A cut that returns to an earlier vertex leaves its closed loop in the spine
- where: packages/geom/src/booleans/cutPolyline.ts:47 (splitLoops)
- scenario: Inside a filled rectangle, draw (1,2) → (3,2) → (5,2) → (5,4) → (3,4) → (3,2) → (2,1). The interior rectangle has closed, but the intersection at (3,2) is at segment endpoints, so properCrossing rejects it. The final-point check also misses it, and interiorLoops returns no loop to cut out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint intersections excluded from loop extraction
- confidence: sure

## A hole near a curved rim is dropped when its probe falls outside the sampled outline
- where: packages/geom/src/booleans/cutRegions.ts:16 (assembleRegions)
- scenario: Split a shape below the quadratic rim (0,0) → control (16,512) → (32,0), with a small rectangular hole at x=.995..1.005 and y=30.4..30.6. A cut across the lower part leaves the hole in the upper region. At x=1 the true rim has y=31 but the chord between the first two samples has y=30. The hole probe is above the sampled rim, so the hole goes unassigned and the output fills it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sampled containment for exact curved boundaries
- confidence: sure

## Knife chords crossing at a polyline vertex bypass sequential splitting
- where: packages/geom/src/booleans/cutPolyline.ts:166 (polylinesCross)
- scenario: Cut the square [0,10] × [0,10] along (-1,5) → (5,5) → (11,5) → (11,-1) → (5,-1) → (5,11). The horizontal and vertical chords cross at (5,5), but the horizontal chord has a vertex there. properCrossing rejects each pair at that endpoint, so knife accepts both chords in one trace. With alternating boundary endpoints the chord jumps connect all four boundary arcs into one cycle instead of dividing the square into four pieces.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/splitBySegment.ts
- size: function
- cause: chord conflict detection ignores crossings at joints
- confidence: sure

## An unused mesh vertex can move a triangle's boundary
- where: packages/geom/src/booleans/meshJunctions.ts:71 (junctionRings)
- scenario: Union the Float32 mesh with triangles [(0,0),(100,0),(0,100)] and [(50,10),(52,30),(48,30)]. Add an unreferenced vertex at (16777216,0). It raises eps to 16, causing (50,10) to be inserted into the outer triangle's bottom edge. The outline now excludes points such as (50,5) that the indexed triangles cover.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snap tolerance depends on unreferenced vertices
- confidence: sure

## Revisiting an open stroke's endpoint in its interior suppresses a real snip
- where: packages/geom/src/booleans/splitBySegment.ts:197 (snipStations)
- scenario: Snip the open stroke M0 0 L4 0 L4 4 L0 0 L-4 4 with the cutter (0,-1) → (0,1). The interior visit to (0,0) crosses from the right of the cutter to its left, but its position equals the stroke's initial point, so the filter discards it and the operation returns null.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint identity inferred from coordinates
- confidence: sure

## Repeated cuts at the same stroke station add a duplicate run
- where: packages/geom/src/booleans/cutLoops.ts:60 (arcBetween)
- scenario: Snip the open stroke M-5 0 L5 0 with the cutter (0,-2) → (0,2) → (2,2) → (2,-2) → (0,-2) → (0,2) → (1,3). Two upward passes hit the same station at (0,0). Between those equal stations arcBetween appends the tail from (0,0) to (5,0) and then the head from (-5,0) to (0,0). This generates an extra output path where the station should split the stroke only once.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/splitBySegment.ts
- size: function
- cause: repeated stations are treated as a wraparound arc
- confidence: sure

## Empty face arrangements bypass flatten-tolerance validation
- where: packages/geom/src/booleans/ops.ts:145 (pathFaceArrangement)
- scenario: Call pathFaceArrangement([], { flattenTolerance: 0 }). The documented RangeError for a nonpositive tolerance is skipped, and the call returns empty faces and neighbors.
- evidence: read
- severity: low
- fix:
- size: line
- cause: early return precedes option validation
- confidence: sure

## Merge groups NaN keys together despite its strict-equality contract
- where: packages/geom/src/booleans/ops.ts:214 (pathMerge)
- scenario: Merge two visible disjoint rectangles with a computed key that is NaN for both. Both merge implementations use Map key equality, producing one piece with both sources even though NaN === NaN is false and the documented rule requires separate pieces.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/curvePieces.ts
- size: function
- cause: SameValueZero keys used for strict equality
- confidence: sure

## A cut joint misses a crossing when its probe steps past a second crossing
- where: packages/geom/src/booleans/cutCrossings.ts:156 (probe)
- scenario: Snip the quadratic with x(t)=t−1/2 and y(t)=(t−1/2)(t−1/2−2^-15) using the straight polyline (-1,0) → (0,0) → (1,0). The first root lands at the cutter joint and the second lies just after it. The joint's forward probe advances by 10^-4, past the second root, so both probes see positive y and the first snip is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed probe step crosses another station
- confidence: sure

## Opposite-wound duplicate triangles can cancel after a large translation
- where: packages/geom/src/booleans/meshOutline.ts:115 (ringArea)
- scenario: In a Float64 mesh let A=100000000 and use vertices (A,A), (A+1,A), (A,A+1), with indices [0,1,2, 0,2,1]. The translated edge-difference test keeps both triangles, but the absolute-coordinate shoelace sum rounds to zero because the +1 in (A+1)^2 is lost. Neither ring is reversed and all directed edges cancel. The union should cover the triangle once.
- evidence: read
- severity: low
- fix:
- size: function
- cause: winding test loses area to cancellation at large offsets
- confidence: sure

## Nonzero face coverage wraps to zero after 65536 coincident contours
- where: packages/geom/src/booleans/faceCycles.ts:89 (cycleWindings)
- scenario: Pass one nonzero polygon with 65536 identical, same-direction square subpaths to pathFaceArrangement. Each side's accumulated count is 65536, but the interior cycle stores that count in an Int16Array and reads it back as zero. The square has no face in the output even though its winding is nonzero.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/curveFaces.ts
- size: line
- cause: winding accumulator is narrower than edge counts
- confidence: sure

## A cutter joint merges separate visits by the same stroke
- where: packages/geom/src/booleans/cutCrossings.ts:100 (jointCrossings)
- scenario: Snip M-4 -2 L0 0 L4 2 L4 -2 L0 0 L-4 2 along (0,-1) → (0,0) → (0,1). The stroke passes through the cutter joint at two different contour stations, once in each direction. The candidates are grouped by the joint and point coordinates alone. One representative survives, so the stroke yields two runs instead of three.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: joint deduplication ignores the contour station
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
packages/geom/src/booleans/snipAtCrossings.ts
packages/geom/src/booleans/splitBySegment.ts
packages/geom/src/booleans/trianglesToPath.ts
packages/geom/src/booleans/vertexFans.ts

<!-- done: 12 findings, files read: 20 -->
