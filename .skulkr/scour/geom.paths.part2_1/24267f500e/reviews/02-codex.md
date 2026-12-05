## A small tolerance or large coordinate can hang region merging
- where: packages/geom/src/paths/mergeRegion.ts:214 (welder)
- scenario: Merge a rectangle around x = 1e12 with the default tolerance. The grid x index is about 1e17, where adding or subtracting 1 leaves it unchanged. The neighbor loop never advances, so a finite rectangle never returns its outline. A rectangle around x = 1 with tolerance 1e-15 has the same failure.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: incrementing a grid index beyond safe integer precision
- confidence: sure

## A crossing inside one cubic is never cut
- where: packages/geom/src/paths/mergeRegion.ts:56 (mergeRegion)
- scenario: Merge the closed path "M36 0 C-28 12 -28 -40 36 36 Z". The cubic meets itself at (0,0) at t = 1/4 and 3/4. The closing line at x = 36 has no interior crossing. The whole cubic is therefore retained, reversed, or discarded as a unit based on one midpoint probe, so the result cannot trace both lobes as separate boundaries.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/crossingsAmong.ts
- size: design
- cause: crossing search omits same-segment pairs and cutting skips repeated points
- confidence: sure

## Point-touching outlines are stitched into one self-touching contour
- where: packages/geom/src/paths/mergeRegion.ts:347 (chain)
- scenario: Merge "M0 0 H10 V10 H0 Z M0 0 H-10 V-10 H0 Z M20 0 V10 H30 V0 Z". The disjoint third square is oppositely wound and triggers rebuilding. After the walk completes the first square at (0,0), it takes the second square's unused outgoing edge and emits both as one self-touching contour. The two squares should remain separate outlines, so a stroke can join each square at its own corner.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: chaining continues past ring closure and selects outgoing edges by insertion order
- confidence: sure

## A malformed repeated arc can be skipped without ending the path
- where: packages/geom/src/paths/pathData.ts:74 (readArcArgs)
- scenario: Parse "M0 0 A10 10 0 0 1 20 0 $ L30 0". The arc reader stops at the invalid token after a complete group but returns just seven arguments, so the parser emits the later line without warning. The valid arc should survive and the path should end at the error.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathFromD.ts
- size: function
- cause: early tokenizer termination loses the error position
- confidence: sure

## An out-of-range coordinate shifts all following coordinate pairs
- where: packages/geom/src/paths/pathData.ts:57 (readNumbers)
- scenario: Parse "M0 0 L1e999 10 20 30 40". The overflowing x drops out, producing two lines to (10,20) and (30,40) without warning. The invalid pair should end the path at the move, with later coordinates retaining their original slots.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathFromD.ts
- size: function
- cause: discarded numeric token changes argument alignment
- confidence: sure

## A large SVG arc can collapse when its endpoints are close
- where: packages/geom/src/paths/pathFromD.ts:265 (arcToCubics)
- scenario: Parse "M0 0 A1000000000 1000000000 0 1 1 2 0". The normalized endpoint vectors differ by about 2e-9 radians, so their normalized dot product rounds to 1. The cross product gives the computed zero a negative sign, but negative zero fails the sweep correction's less-than-zero test. The parser emits one collapsed cubic along the chord instead of almost a full circle.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: acos loses small angles and signed zero bypasses sweep correction
- confidence: sure

## World projection reshapes rounded corners under skew or unequal scale
- where: packages/geom/src/paths/pathInWorld.ts:58 (pathInWorld)
- scenario: Project a rounded 100-by-100 square with radius 10 and transform [2,0,0,1]. Painting rounds the local square and then stretches it, yielding 20-by-10 corner arcs. The projected path stretches the anchors and changes the scalar radius to about 14.14, so measuring or picking its resolved corners uses different geometry.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: transforms unresolved corners instead of using the shared pose geometry helper
- confidence: sure

## Reapplying a singular pose destroys an edit already stored in world space
- where: packages/geom/src/paths/pathInWorld.ts:83 (worldEditToStorage)
- scenario: Store a replacement diagonal from (10,10) to (30,30) for a pose with transform [1,0,0,0]. The fallback aligns the diagonal as world geometry and keeps the singular matrix. Reading the returned pair through pathInWorld collapses it to a horizontal line. The fallback should preserve the edited shape or explicitly reject a shape the frame cannot reproduce.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: singular fallback keeps a frame it did not undo
- confidence: sure

## Coarse heading tolerance can report a nonzero loop as length zero
- where: packages/geom/src/paths/pathMeasure.ts:112 (measurePath)
- scenario: Measure "M0 0 C0 10 10 10 0 0 Z" with flattenTolerance 100. Flattening emits only the repeated start point and drops the duplicate at close, leaving no chords. The measure reports length zero and every station at (0,0), even though the independent length table has the positive length of the cubic. Length and station positions should survive a change in heading tolerance.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: exact geometry falls back to a point when the heading approximation has no chords
- confidence: sure

## Nearest station at a subpath end maps to a different point in at()
- where: packages/geom/src/paths/pathMeasure.ts:161 (measurePath.nearest)
- scenario: For "M0 0 H10 M100 0 H110", nearest({x:10,y:0}) reports s = 10 and point (10,0). at(10) chooses the chord starting at distance 10 and returns (100,0), a jump of 90 units. The library's pointAtLength gives (10,0) at this boundary, and the advertised inverse should agree for the earlier endpoint.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: nearest returns a shared station using a different boundary convention from at
- confidence: sure

## Region merging discards intersections far from a long edge's endpoint
- where: packages/geom/src/paths/mergeRegion.ts:236 (crossingPoint)
- scenario: Merge an origin-free polygon command stream containing a rectangle spanning x = 0 to 1e8 and y = 0 to 20 and one spanning x = 1 to 2 and y = -10 to 10. The intersections on the long top edge are 1 and 2 units from its endpoint, far outside the default 0.00001 join distance. Their edge parameters are 1e-8 and 2e-8, so both are assigned to (0,0) and no cut is made on the long edge. The union cannot trace the exposed tab at its real corners.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/crossingsAmong.ts
- size: function
- cause: fixed parameter epsilon substitutes for a geometric endpoint distance
- confidence: sure

## Coincident line and cubic encodings leave a doubled outline edge
- where: packages/geom/src/paths/mergeRegion.ts:138 (once)
- scenario: Merge "M0 0 H10 V10 H0 Z M0 0 C1 0 2 0 10 0 V10 H0 Z". Both top edges trace exactly the same line and both pass the fill-side probe. Their deduplication keys differ because one is a cubic. The other sides are deduplicated, so chaining emits the first square plus an extra closed top-edge run, which is stroked on top of the square.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: deduplication keys geometry by command encoding
- confidence: sure

## Anchor-drag snap geometry gains straight extensions at rounded corners
- where: packages/geom/src/paths/pathAwayFromAnchors.ts:17 (run)
- scenario: Give a 100-by-100 square radius-10 corners and mark only the top-left anchor moving. The retained right and bottom edges originally start or end 10 units from the top-right and bottom-left corners. Re-encoding them as an open run makes the corner resolver drop those now-endpoint cuts, so the snap path gains 10-unit extensions to the raw corners where the original edges did not run.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: trimming is recomputed after removing neighboring segments
- confidence: sure

## A shallow circular extension can start off its source endpoint
- where: packages/geom/src/paths/pathEndExtension.ts:98 (arcPieces)
- scenario: Request a curvature extension of length 2e10 from point (0,1), tangent (1,0), curvature 1e-16. The turn exceeds the straight cutoff. The circle center's y rounds to 1e16, the computed radius vector's y rounds to -1e16, and the first cubic starts at (0,0) instead of (0,1). The endpoint and handles should be computed relative to the original point so cancellation cannot shift the join.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: reconstructs endpoints by subtracting nearly equal radius-scale values
- confidence: sure

## A side probe can jump across a thin region and erase it
- where: packages/geom/src/paths/mergeRegion.ts:323 (filledSide)
- scenario: Merge "M0 0 H10000 L0 1.5 Z" with tolerance 1000. No corner is within the documented join distance of 1 from another. At the midpoints of the two long sides the triangle is about 0.75 units wide, but the probe reaches about 0.977 units on each side. Both probes are outside, so the long sides are dropped and the output loses the triangle's area.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: fixed side probe ignores the distance to the adjacent boundary
- confidence: sure

## Files read
packages/geom/src/paths/markers.ts
packages/geom/src/paths/mergeRegion.ts
packages/geom/src/paths/nearestAnchor.ts
packages/geom/src/paths/pathAt.ts
packages/geom/src/paths/pathAwayFromAnchors.ts
packages/geom/src/paths/pathData.ts
packages/geom/src/paths/pathDistance.ts
packages/geom/src/paths/pathEndExtension.ts
packages/geom/src/paths/pathFromD.ts
packages/geom/src/paths/pathInWorld.ts
packages/geom/src/paths/pathMeasure.ts
<!-- done: 15 findings, files read: 11 -->
