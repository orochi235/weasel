## A loop closed at an intermediate cut vertex is missed
- where: packages/geom/src/booleans/cutPolyline.ts:56 (splitLoops)
- scenario: Inside a rectangle enclosing the entire cut, draw through (1,1), (2,2), (6,2), (4,6), (2,2), (1,5). The triangle closes at the second visit to (2,2), but the endpoint hit is excluded and the full run ends away from its start. The cut yields no interior piece where it should cut out the triangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: self-crossing detection excludes endpoint hits and only checks closure at the end of the spine
- confidence: sure

## A translated thin triangle can disappear during junction insertion
- where: packages/geom/src/booleans/meshJunctions.ts:88 (junctionRings)
- scenario: A Float32 mesh with one triangle at (1000000,0), (1000010,0), (1000005,0.5) has area 2.5. The coordinate-scaled tolerance is about 0.95, so its apex is inserted into its own base. The resulting ring walks each of the two sides both ways and has zero fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: proximity test accepts the triangle's own opposite vertex as a junction
- confidence: sure

## Arrangement winding wraps to zero after 65,536 coincident passes
- where: packages/geom/src/booleans/faceCycles.ts:89 (cycleWindings)
- scenario: One nonzero path can contain 65,536 equally oriented copies of a square. The aggregated edge count is 65,536 and the winding propagated inside the square wraps to zero in the Int16Array, so the arrangement can label the filled square as outside.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/curveFaces.ts
- size: line
- cause: winding accumulator narrower than edge multiplicities
- confidence: likely

## Crossing at a cut joint loses repeated visits by the target path
- where: packages/geom/src/booleans/cutCrossings.ts:100 (jointCrossings)
- scenario: Snip the open path M -1 -1 L 1 1 L 1 -1 L -1 1 with the cut (-0.5,0), (0,0), (0.5,0). The first and last target segments both cross at the cut joint (0,0). Grouping by cut position alone consumes detections for both target stations and emits only one, leaving one crossing unsnipped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: joint candidates keyed by position without target station identity
- confidence: sure

## A cut that doubles back at a stroke produces a snip on contact
- where: packages/geom/src/booleans/cutCrossings.ts:143 (jointSide)
- scenario: Snip the vertical segment (0,-2) to (0,2) with (-5,0), (0,0), (-3,0). The cut approaches the stroke and reverses along the same ray. The zero-turn branch classifies the two stroke probes by the outgoing line and declares a crossing, splitting a stroke that the cut only touches.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a reversal is classified as a straight-through joint
- confidence: sure

## Repeated cut passes at the same stroke station duplicate closed runs
- where: packages/geom/src/booleans/splitBySegment.ts:196 (snipStations)
- scenario: Snip a rectangle from (0,0) to (10,10) with (-2,5), (3,5), (-3,5). Both passes through its left edge produce the same target station. Each pair of equal stations wraps all the way around in arcBetween, so two copies of the opened rectangle are returned where there should be one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: crossing stations are sorted without deduplication
- confidence: sure

## An interior stroke crossing is discarded when it revisits an endpoint
- where: packages/geom/src/booleans/splitBySegment.ts:197 (snipStations)
- scenario: Snip M 0 0 L 2 2 L -2 2 L -2 -2 L 2 2 with the cut (0,-0.5) to (0,0.5). The final diagonal crosses at (0,0) in its interior. The coordinate match with the initial move point removes the station, so the stroke remains unsplit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint exclusion compares coordinates instead of contour positions
- confidence: sure

## Knife chords that cross at a polyline vertex are traced together
- where: packages/geom/src/booleans/cutPolyline.ts:166 (polylinesCross)
- scenario: Cut a rectangle from (0,0) to (10,10) along (-1,5), (5,5), (11,5), (11,-1), (5,-1), (5,11). The horizontal and vertical chords cross at the horizontal chord's middle vertex. The proper-interior test misses the crossing, so the knife accepts both in one pass without a junction, traces a single boundary walk through the alternating endpoints, and fails to return four pieces.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: polyline crossing predicate excludes crossings at segment endpoints
- confidence: sure

## Splitting a curved region can fill a hole close to its rim
- where: packages/geom/src/booleans/cutRegions.ts:17 (assembleRegions)
- scenario: Start with M 0 0 L 32 0 Q 16 32 0 0 Z and a clockwise rectangular hole spanning x=0.748 to 0.752 and y=1.440 to 1.450. Cut vertically through x=24. At x=0.75 the left piece's quadratic reaches y=1.46484, but its first sampled chord reaches only y=1.42969. The hole midpoint is inside the true left piece and outside its sampled boundary, so the hole is omitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hole ownership uses a fixed polygonal approximation of curved boundaries
- confidence: sure

## Merge combines NaN keys despite its strict-equality contract
- where: packages/geom/src/booleans/ops.ts:210 (pathMerge)
- scenario: Merge two disjoint visible paths with a numeric key callback that yields NaN for both, for example through parsing absent metadata. Both the curved and flattened paths group the inputs into one piece because Map identifies NaN keys, while the documented strict comparison gives NaN === NaN as false.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/curvePieces.ts
- size: function
- cause: SameValueZero map keys implement different equality from the public contract
- confidence: sure

## Empty face arrangements bypass documented tolerance validation
- where: packages/geom/src/booleans/ops.ts:145 (pathFaceArrangement)
- scenario: Calling pathFaceArrangement([], { flattenTolerance: 0 }) returns an empty result. The same option with a rectangle throws RangeError, as documented for any tolerance that is not positive and finite.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-input return precedes option validation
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

<!-- done: 11 findings, files read: 20 -->
