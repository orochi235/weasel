## Knife misses entry when the cut turns inward after following a boundary
- where: packages/geom/src/booleans/cutCrossings.ts:116 (jointCrossings)
- scenario: Cut the rectangle [0,10] × [0,10] with (-1,0) → (5,0) → (5,11). The cut follows the bottom edge before turning into the fill and exiting at (5,10). The vertical leg supplies a joint candidate at (5,0), but the boundary probe behind it is on the horizontal leg. There is no candidate for that collinear leg, so the lookup returns zero and drops the entry. The knife returns null instead of splitting along x=5 from y=0 to y=10.
- evidence: read
- severity: medium
- size: function
- cause: overlap transition requires a crossing candidate on the collinear leg
- confidence: sure

## A probe across a contour segment join can skip a nearby crossing
- where: packages/geom/src/booleans/cutCrossings.ts:179 (probe)
- scenario: Snip the open path M -2 -1999.9 Q -1 0.05 0 0 L 1 1 with the cut (-10,0) → (0,0) → (0,10). The quadratic's y has roots at t=0.99995 and t=1, and x is negative until the joint. Immediately before the joint it is in the left wedge, and immediately after it is on the right. The backward probe from the line's start samples the quadratic at t=0.9999, below y=0 and already on the right, so the joint snip is missed.
- evidence: read
- severity: low
- size: function
- cause: probe limits its step using events from the current segment only
- confidence: sure

## Knife retains a retraced spur in the new piece boundaries
- where: packages/geom/src/booleans/cutPolyline.ts:83 (firstReturn)
- scenario: Cut the rectangle [0,10] × [0,10] with (-1,5) → (4,5) → (4,8) → (4,5) → (11,5). When the cut reverses at (4,8), its return to (4,5) is the penultimate spine vertex, which firstReturn skips. The two pieces include the doubled vertical spur as strokable edges along their new boundaries. The retraced excursion encloses no region and the cut between the pieces is the horizontal chord.
- evidence: read
- severity: medium
- size: function
- cause: return detection excludes the penultimate vertex along with the adjacent segment
- confidence: sure

## An interior loop can straddle a knife chord and add overlapping fill
- where: packages/geom/src/booleans/cutPolyline.ts:154 (interiorLoops)
- scenario: On the rectangle [0,10] × [0,10], draw (4,5) → (5,4) → (6,5) → (5,6) → (4,5) → (-1,4) → (-1,5) → (11,5). The last leg cuts the rectangle horizontally and intersects the earlier diamond through two of its vertices. Both hits are rejected by the strict-interior segment test. The diamond is then assigned to the lower region using the midpoint of its first edge, even though half of it lies in the upper region. The result includes a separate diamond overlapping the upper piece. The documented chord-through-loop rule should leave the diamond uncut.
- evidence: read
- severity: medium
- size: function
- cause: loop rejection ignores transverse intersections at vertices
- confidence: sure

## A later boundary graze suppresses a strictly interior knife loop
- where: packages/geom/src/booleans/cutPolyline.ts:149 (interiorLoops)
- scenario: On the rectangle [0,10] × [0,10], draw (2,8) → (4,8) → (3,6) → (2,8) → (5,0) → (6,2) → (7,3) → (8,2) → (9,3). The first three legs close a triangle entirely inside the fill. The remaining cut only touches the y=0 edge and stays inside, so the whole cut is one run. Its parameter midpoint is (5,0), where the winding ray reports zero because all contour ordinates are nonnegative and zero counts as positive. The run is discarded and the triangle is never cut out.
- evidence: read
- severity: medium
- size: function
- cause: one boundary-sensitive midpoint decides whether to search the entire run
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
