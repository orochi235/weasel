## A cut misses a loop when it returns to an earlier interior vertex
- where: packages/geom/src/booleans/cutPolyline.ts:56 (splitLoops)
- scenario: Inside a filled rectangle, draw (1,2) → (2,2) → (4,2) → (4,4) → (2,4) → (2,2) → (1,1). The square should become its own region. The return to (2,2) is excluded by the strict segment-interior test, and the final spine point differs from the first, so no loop is emitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint revisits excluded from loop detection
- confidence: sure

## An empty arrangement bypasses flattening tolerance validation
- where: packages/geom/src/booleans/ops.ts:145 (pathFaceArrangement)
- scenario: A caller passing `{ flattenTolerance: 0 }` gets a RangeError for a nonempty collection but gets an empty arrangement after the last shape is removed. The option contract says every non-positive or non-finite tolerance throws.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-input return precedes validation
- confidence: sure

## Merge groups NaN keys despite its strict-equality contract
- where: packages/geom/src/booleans/ops.ts:212 (pathMerge)
- scenario: Merge two disjoint rectangles with `keyOf` returning NaN for both, for example when a numeric paint attribute is unavailable. Their paths are grouped into one piece although each key compares unequal to the other under the documented comparison. Both the curved and flattened branches use Map key equality.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/curvePieces.ts
- size: function
- cause: SameValueZero key comparison
- confidence: sure

## Translating a thin triangle can erase its fill
- where: packages/geom/src/booleans/meshJunctions.ts:71 (junctionRings)
- scenario: Supply Float32Array vertices (1000000,0), (1000010,0), (1000005,0.5) and one triangle. The approximately 0.954 tolerance admits the triangle's own apex onto its base. The resulting ring goes out and back on the same two edges, erasing a triangle with area 2.5. The same triangle near the origin survives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tolerance snaps the triangle's opposite vertex onto its own edge
- confidence: sure

## A long mesh contour can exceed the engine's argument limit
- where: packages/geom/src/booleans/meshOutline.ts:110 (bridge)
- scenario: If a mesh boundary reaches the outline fallback with a contour of several hundred thousand vertices, `ring.push(...loop, loop[0])` passes every vertex as a separate function argument and throws a RangeError on engines such as V8. An incremental append can produce the closed ring at that size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded argument spread
- confidence: likely

## Scissors skips an interior crossing that revisits the start coordinate
- where: packages/geom/src/booleans/splitBySegment.ts:197 (snipStations)
- scenario: Snip the open path `M0 0 L2 1 L0 0 L-2 1` with a vertical segment through x=0 that extends above and below y=0. The return to (0,0) between the second and third lines crosses from right to left and should split the stroke there. The coordinate-based filter drops that interior station because it shares the start coordinate, so the call returns null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint test uses position in space instead of path position
- confidence: sure

## Retracing a cut emits duplicate copies of an opened contour
- where: packages/geom/src/booleans/cutLoops.ts:60 (arcBetween)
- scenario: Snip the closed rectangle from (0,0) to (10,10) with (-1,5) → (11,5) → (-1,5). Each side's station is recorded twice. An equal-station pair takes the wraparound branch and emits a full lap. Scissors returns four runs, two of which are overlapping full laps, instead of the two runs between the distinct cuts.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/splitBySegment.ts
- size: function
- cause: duplicate contour stations are treated as a full wrap
- confidence: sure

## A bend in the cutting polyline merges separate visits of the stroke
- where: packages/geom/src/booleans/cutCrossings.ts:100 (jointCrossings)
- scenario: Snip the open stroke `M-2 -1 L0 0 L2 1 L2 -1 L0 0 L-2 1` with (0,-2) → (0,0) → (0,2). The stroke crosses the cut twice at distinct path positions. Grouping by joint and point merges them into one detection, returning two runs instead of three. The same straight cutter without the middle vertex finds both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: joint deduplication ignores contour position
- confidence: sure

## Knife can fill a hole close to a curved outer boundary
- where: packages/geom/src/booleans/cutRegions.ts:17 (assembleRegions)
- scenario: Use an even-odd outer contour with a parabolic top from (-1,0) to (1,0) via the quadratic control (0,2), and close it around a base at y=-1. Place a small rectangular hole at x from -0.9376 to -0.9374 and y from 0.1185 to 0.1195. A horizontal knife cut at y=-0.5 should leave the hole in the upper piece. At the hole the sampled top chord is near y=0.1172 while the actual curve is near y=0.1211. The sampled containment test assigns the untouched hole to no piece, filling it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed chord sampling used for hole containment
- confidence: sure

## Opposite index orders can cancel two identical triangles
- where: packages/geom/src/booleans/meshOutline.ts:115 (ringArea)
- scenario: With B = 2^27, submit the triangle (B,B), (B+1,B), (B,B+1) twice, once in each orientation. The translated area check in trianglesToPath retains both. The absolute-coordinate shoelace products lose the unit determinant, so both ring areas appear zero. Their edges cancel and the union is empty instead of one triangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation in unshifted shoelace products
- confidence: sure

## Reconstructing an endpoint can invent a mesh crossing
- where: packages/geom/src/booleans/edgeCrossings.ts:74 (crossingsOf)
- scenario: Compare the edge (0,-0.25) → (2,0.75) with (1,10^16) → (1,0.5). At x=1 the first edge is at y=0.25, below the second edge. The bounding boxes still overlap. Subtracting 10^16 from 0.5 rounds to -10^16, so reconstructing the endpoint makes its y appear to be 0. The side tests then emit a crossing and winding step for disjoint edges.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lossy endpoint reconstruction
- confidence: sure

## Knife fails to sequence two chords that cross at a sampled vertex
- where: packages/geom/src/booleans/cutPolyline.ts:166 (polylinesCross)
- scenario: Cut the rectangle from (0,0) to (10,10) along (-1,5) → (5,5) → (11,5) → (11,11) → (5,11) → (5,5) → (5,-1). The horizontal and vertical chords cross at (5,5), an internal polyline vertex on each. The segment-interior test reports no crossing and knife traces both chords at once without a junction. The alternating boundary endpoints produce one tracing cycle instead of four pieces.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment endpoints excluded even when they are internal polyline crossings
- confidence: sure

## Trim returns a visible piece for a zero-width rectangle
- where: packages/geom/src/booleans/ops.ts:196 (pathTrim)
- scenario: Call `pathTrim({ kind: 'rect', x: 0, y: 0, width: 0, height: 20 })` with a collapsed shape from an editor. The straight-path fallback forwards the first polygon without clipping it. The adapter represents the rectangle as a nonempty polygon array even though it encloses nothing, so trim returns a piece naming input 0 instead of no pieces.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/adapter.ts
- size: line
- cause: unnormalized degenerate polygon passes the visibility test
- confidence: sure

## A nonzero arrangement winding can wrap to zero
- where: packages/geom/src/booleans/faceCycles.ts:89 (cycleWindings)
- scenario: Pass one nonzero compound path containing 65,536 copies of the same rectangle in the same direction, such as geometry repeated by a procedural source. Its coincident edges carry a count of 65,536. The arrangement stores that winding as zero in an Int16Array, so the interior is classified as uncovered instead of being returned as one face.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/curveFaces.ts
- size: line
- cause: winding accumulator wraps at 16 bits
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

<!-- done: 14 findings, files read: 20 -->
