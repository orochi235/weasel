## Welding skips previously supplied points that were snapped
- where: packages/geom/src/paths/pointWelder.ts:29 (welder)
- scenario: With snap 1, give it (0,0), (0.75,0), then (1.5,0). The third point maps to itself even though the first previously supplied point within range is (0.75,0). The documented lookup describes all supplied points, while the implementation only searches representatives.
- evidence: read
- severity: low
- fix:
- size: function
- cause: grid indexes only unsnapped points
- confidence: sure

## Reach ignores distinct nearby strokes at ordinary canvas coordinates
- where: packages/geom/src/paths/reachPath.ts:137 (crossingPieces)
- scenario: Extend a horizontal path from (10000,0) toward a vertical boundary at x=10000.005 in tangent mode. This gap is several float32 steps at that coordinate, but the valid hit is dropped by the 0.01 cutoff. The endpoint should reach the first distinct boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint noise cutoff applied to every crossing
- confidence: sure

## Reach can report a full turn as a new hit on the segment it grew from
- where: packages/geom/src/paths/reachPath.ts:49 (strokesOf)
- scenario: Follow a curved open end with a cubic whose two controls and endpoint all sit on the old endpoint. Reach in curvature mode with no external boundaries. The end frame takes its direction and curvature from the last segment of nonzero extent, but the intersection parser retains the zero-extent cubic and the own-segment check names it. A full turn returning to the curved segment's endpoint can qualify as a new hit even when there is no other crossing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the end frame and crossing search identify different terminal segments
- confidence: likely

## Reach reports nominal arc length for the actual cubic it appends
- where: packages/geom/src/paths/reachPath.ts:147 (crossingPieces)
- scenario: In curvature mode, give an end of radius 100 a boundary at its quarter-turn point. The quarter-turn cubic drawn by the extension has length about 157.102, but Reach reports about 157.080 because pieceLengthAt normalizes the cubic length to the nominal circular arc. A maxDistance located between the two lengths can also admit an extension whose drawn length exceeds the limit.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathEndExtension.ts
- size: function
- cause: nominal piece length used for drawn geometry
- confidence: sure

## Resampling can erase a retraced section with zero geometric error
- where: packages/geom/src/paths/resamplePath.ts:223 (fitPiece)
- scenario: Resample M0 0 L100 0 L20 0 L120 0 with count 2 and keepCorners false. Both endpoint headings are rightward and every sample lies on the final chord, so the result is one 120-unit line in place of a 280-unit walk that doubles back twice. The target count should still preserve the path's travel through the sampled reversals.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: line fit checks distance without sample order
- confidence: sure

## A tangent-constrained fit falls back to longer handles when both bounds are active
- where: packages/geom/src/paths/schneiderFit.ts:237 (heldAboveFloor)
- scenario: Fit samples (0,0), (5,5), (10,0) with both handle directions (1,0), params [0,0.5,1], and passes 0. Both solved lengths are zero. The best lengths above the imposed floor are both at that floor, but the fitter uses 10/3 for both, moving the fitted midpoint from approximately (5,0) to (7.5,0) and increasing its error.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no least-squares candidate for two active bounds
- confidence: sure

## Resampling leaves the stored closing anchor without provenance
- where: packages/geom/src/paths/resamplePath.ts:111 (resamplePathTracked)
- scenario: Resample a smooth closed cubic loop with vertex colors. The writer stores the closing cubic's endpoint as a coordinate pair, and per-anchor data counts that command, but anchorPointIndices reports the folded seam anchor only once. The closing endpoint stays null in origins, so the Resample action cannot carry its original color to that command.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: decoded anchor indexes omit the closing command's stored point
- confidence: sure

## Resampling emits invalid provenance for an implicit start
- where: packages/geom/src/paths/resamplePath.ts:78 (resamplePathTracked)
- scenario: Resample a command stream starting with L to (100,0) with count 3. The implicit starting anchor has no stored source point. Once resampling writes it as M, its origin is {a:-1,b:-1,t:0}, and the midpoint also names -1 as one source. A per-point remap reads a missing value instead of carrying the adjacent stored point, or reporting no source where no mapping exists.
- evidence: read
- severity: low
- fix:
- size: function
- cause: implicit-anchor sentinel used as a source index
- confidence: sure

## Simplification drops a corner spec on an interior coincident stop
- where: packages/geom/src/paths/simplifyPath.ts:146 (fitStops)
- scenario: Simplify M0 0 L10 0 L10 0 L10 10 where only the second anchor at (10,0) carries a round corner spec. The zero-length run between the two coincident stops is skipped. The incoming fit copies the first stop's absent spec, and the outgoing fit never copies its starting stop's spec. The surviving turn loses the second stop's corner setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: interior skipped runs never transfer their corner specs
- confidence: sure

## Files read

packages/geom/src/paths/pathOrigin.ts
packages/geom/src/paths/pathStructure.ts
packages/geom/src/paths/pathToD.ts
packages/geom/src/paths/pointWelder.ts
packages/geom/src/paths/poiseHandles.ts
packages/geom/src/paths/puckerBloatPath.ts
packages/geom/src/paths/reachPath.ts
packages/geom/src/paths/repeatAlongPath.ts
packages/geom/src/paths/resamplePath.ts
packages/geom/src/paths/roughenPath.ts
packages/geom/src/paths/samePolygon.ts
packages/geom/src/paths/schneiderFit.ts
packages/geom/src/paths/segmentLength.ts
packages/geom/src/paths/segmentType.ts
packages/geom/src/paths/simplifyAnchors.ts
packages/geom/src/paths/simplifyPath.ts
<!-- done: 9 findings, files read: 16 -->
