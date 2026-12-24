## Partial backtracking leaves overlapping segments in the cut spine
- where: packages/geom/src/booleans/cutPolyline.ts:75 (firstReturn)
- scenario: A freehand run through (0,0), (10,0), (5,0), (5,5) retraces half of its first segment. The reverse step is appended unchanged because the search excludes the final spine edge. Instead of a simple spine from (0,0) through (5,0) to (5,5), the cut carries a doubled spur into its output boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: adjacent collinear reversals are skipped
- confidence: sure

## A chord can cut through an interior loop at sampled vertices without suppressing the loop
- where: packages/geom/src/booleans/cutPolyline.ts:154 (interiorLoops)
- scenario: Cut a 10-by-10 square along (-1,5), (4,5), (6,5), (11,5), then stay outside via (11,-1), (3,-1), enter at (3,3), and draw a loop through (7,3), (5,7), (3,3). The first chord runs through the loop at its own sampled vertices (4,5) and (6,5). The proper-crossing predicate rejects both hits. The loop is accepted and its bottom edge selects the lower piece, so a loop spanning both pieces is subtracted from just one. The chord should leave that loop uncut.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: proper intersection test excludes crossings at vertices
- confidence: sure

## Curve-preserving merge calls the key function for wholly hidden inputs
- where: packages/geom/src/booleans/curvePieces.ts:42 (curveMerge)
- scenario: Merge a small ellipse completely covered by a larger ellipse, with a key callback that records the source indices whose paint is requested. The curved path requests both keys even though it already knows only the covering ellipse is visible. The documented trim-then-merge sequence and the fallback in ops.ts request only the covering ellipse's key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: key collection iterates all inputs instead of visible inputs
- confidence: sure

## Knife misses a chord that leaves an outline after following it around a corner
- where: packages/geom/src/booleans/cutCrossings.ts:118 (jointCrossings)
- scenario: Cut the square [0,10] × [0,10] with (-1,0), (10,0), (10,5), (-1,5). The run follows the bottom and right edges before entering the square at (10,5). At that joint the boundary approaches along the cut, and the incoming cut line is collinear with the entire right edge, so there is no incoming-line candidate to recover the side before the shared run. The entry is discarded, leaving the exit at (0,5) without a partner. The horizontal chord should split the square.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: side recovery looks only for a local incoming-line event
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

<!-- done: 4 findings, files read: 21 -->
