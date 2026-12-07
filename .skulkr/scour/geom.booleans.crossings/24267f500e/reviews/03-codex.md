## A cut joint can hide a crossing when a second crossing falls within the probe step
- where: packages/geom/src/booleans/cutCrossings.ts:107 (jointCrossings)
- scenario: Use a straight horizontal cut with a vertex at x=0 and a quadratic contour with x=1000(t-0.5), y=100000(t-0.5)(t-0.50005). The contour crosses at the cut vertex and again at x=0.05. The probes at t=0.5±0.0001 both see positive y, so the first crossing is discarded even though the second is retained.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed parameter probe can pass another crossing
- confidence: sure

## An interior knife loop is missed when the cut returns exactly to an earlier vertex
- where: packages/geom/src/booleans/cutPolyline.ts:60 (splitLoops)
- scenario: In a filled rectangle containing all points, cut along (1,1) → (3,3) → (7,3) → (5,7) → (3,3) → (1,7). The triangle closes at (3,3), but neither leg crossing is interior to both segments and the final point differs from the first. The cut yields no interior loop instead of separating the triangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loop detection excludes endpoint revisits
- confidence: sure

## A knife chord from a hole back to the same hole produces a filled hole
- where: packages/geom/src/booleans/splitBySegment.ts:128 (knife)
- scenario: In a square annulus with outer bounds [0,10]² and hole [3,7]², cut along (4,4) → (4,2) → (6,2) → (6,4). The chord should isolate the cap above the hole and leave an enlarged hole in the other piece. The traced cap is positive and the enlarged hole is negative, but both are treated as outer contours. The negative loop fills on its own and the untouched outer is also returned solid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: traced hole cycles are classified as outer cycles
- confidence: sure

## Revisiting a crossing on the cutting polyline duplicates the snipped stroke
- where: packages/geom/src/booleans/splitBySegment.ts:198 (snipStations)
- scenario: Snip an open line from (-1,0) to (1,0) with [(0,-1),(0,1),(2,1),(2,-1),(0,-1),(0,1)]. Both upward passes through (0,0) become stops at the same stroke parameter. arcBetween wraps around between the equal stops and writes an extra run in addition to the two expected halves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stations ordered but not deduplicated along the stroke
- confidence: sure

## An interior crossing is ignored when it revisits the stroke's endpoint position
- where: packages/geom/src/booleans/splitBySegment.ts:197 (snipStations)
- scenario: Snip the open stroke M 0 0 L 1 1 L 1 -1 L -1 1 L -1 2 with a vertical cut from (0,-0.25) to (0,0.25). The diagonal crosses at (0,0) halfway along a segment, but the crossing is discarded because the stroke happens to start at (0,0).
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint exclusion compares coordinates instead of station parameters
- confidence: sure

## Distinct visits to a cut vertex collapse to one stroke crossing
- where: packages/geom/src/booleans/cutCrossings.ts:100 (jointCrossings)
- scenario: Snip M -1 -1 L 1 1 L -1 -1 L -1 -2 with the cut [(-2,0),(0,0),(2,0)]. The two diagonal segments both cross at the cut vertex and should yield three runs. The crossing candidates at (0,0) are grouped together despite having different stroke segment indices, so only one visit is snipped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: joint candidate matching omits the contour station
- confidence: sure

## Hole assignment can erase a hole near a curved boundary
- where: packages/geom/src/booleans/cutRegions.ts:17 (assembleRegions)
- scenario: Cut across y=8 in the shape bounded below by Q(8,0)(16,16) starting at (0,0), with sides extending to y=20. Place a rectangular hole at x=0.49..0.51, y=0.020..0.024. The true curve is y=x²/16, so the hole belongs to the lower piece, but the sampled chord from x=0 to x=1 lies at y=x/16 above the hole. The hole probe fails containment and the hole disappears.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hole containment uses fixed curve samples
- confidence: likely

## A translated mesh can join triangles across a genuine gap
- where: packages/geom/src/booleans/meshJunctions.ts:71 (junctionRings)
- scenario: Pass float32 vertices for triangles (0,0),(8,0),(0,-8) and (4,0.25),(3,3),(5,3), with all X coordinates translated by 2^20. The gap is still representable, but the edge tolerance exceeds 1. The second triangle's tip is inserted into the first triangle's horizontal edge, adding a wedge of area in the gap and joining two disconnected components.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global coordinate magnitude supplies a broad snapping tolerance
- confidence: sure

## Mesh winding orientation is lost to cancellation at large offsets
- where: packages/geom/src/booleans/meshOutline.ts:53 (meshEdgeCounts)
- scenario: For X=2^30, pass double coordinates for a clockwise unit triangle (X,X),(X,X+1),(X+1,X), with a duplicate counterclockwise triangle using the same vertices. The trianglesToPath area test accepts both. The unshifted shoelace products round away the unit area, so the clockwise triangle is left reversed and all its edges cancel the duplicate's. The union is empty instead of one triangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shoelace products calculated before translating to a local origin
- confidence: sure

## Empty face arrangements bypass flatten tolerance validation
- where: packages/geom/src/booleans/ops.ts:145 (pathFaceArrangement)
- scenario: pathFaceArrangement([], { flattenTolerance: 0 }) returns empty arrays even though the option contract promises RangeError for any nonpositive tolerance. A nonempty list containing an empty path reaches validation and throws for the same option.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-input return precedes tolerance validation
- confidence: sure

## Merge combines NaN paint keys despite the documented strict equality
- where: packages/geom/src/booleans/curvePieces.ts:37 (curveMerge)
- scenario: Call pathMerge with two disjoint visible shapes and a key callback returning NaN for each. The documented === comparison leaves them separate, but Map groups them into one piece naming both sources. The polygon fallback groups them the same way.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/ops.ts
- size: function
- cause: Map uses SameValueZero equality
- confidence: sure

## Knife chords that cross at a polyline vertex are traced as one self-crossing piece
- where: packages/geom/src/booleans/cutPolyline.ts:169 (polylinesCross)
- scenario: Cut the square [0,10]² along (-1,5) → (11,5) → (11,-1) → (5,-1) → (5,5) → (5,11). The vertical chord crosses the horizontal chord at its own polyline vertex. The strict segment test misses the crossing, so knife accepts both chords in the same trace. Their alternating endpoints form one boundary walk through all four arcs and both directions of both chords, instead of four separate pieces.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chord intersection detection excludes crossings at internal vertices
- confidence: sure

## Nonzero face coverage wraps to zero at winding 65,536
- where: packages/geom/src/booleans/faceCycles.ts:89 (cycleWindings)
- scenario: A nonzero operand containing 65,536 copies of a rectangle wound in the same direction yields an arrangement edge run of magnitude 65,536. Crossing from the outside into the bounded cycle stores zero in the Int16Array. The face is dropped even though the input fills the rectangle.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/curveFaces.ts
- size: line
- cause: 16-bit winding accumulation wraps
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

<!-- done: 13 findings, files read: 20 -->
