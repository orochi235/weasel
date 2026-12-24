## Reach can skip a boundary the endpoint has yet to touch
- where: packages/geom/src/paths/reachPath.ts:195 (alreadyTouching)
- scenario: A horizontal path ends at (1000, 0) and is extended toward a vertical stroke at x=1000.00006103515625, the next distinct Float32 coordinate. Both paths can be built with the default origin. The crossing has positive travel, but the two Float32 spacing allowances classify the gap as already touching. Reach skips the first boundary despite the two stored strokes being disjoint.
- evidence: read
- severity: low
- size: function
- cause: the sum of coordinate spacings is used as a geometric contact test
- confidence: sure

## Reach can stop at the far end of a stroke it already overlaps
- where: packages/geom/src/paths/reachPath.ts:162 (crossingPieces)
- scenario: Grow the last end of M0 0 L10 0 in tangent mode, with boundaries M5 0 L20 0 and M30 -5 L30 5. The first boundary already touches the endpoint. The overlap search returns its two ends along the extension, at x=10 and x=20. Reach skips the zero-distance hit and accepts x=20, the point where it leaves the first boundary, ahead of the first new contact at x=30.
- evidence: read
- severity: medium
- size: function
- cause: filtering the start touch by hit location treats the exit from the same overlap as a new meeting
- confidence: sure

## Resampling can silently exceed its deviation tolerance at an unfixed corner
- where: packages/geom/src/paths/resamplePath.ts:239 (fitPiece)
- scenario: Resample a 30-unit horizontal leg followed by a 70-unit vertical leg with count 2, keepCorners false and tolerance 0.000001. The corner at station 30 never lies on a dyadic subdivision boundary. After six halvings the piece from station 29.6875 to 31.25 still contains the right-angle turn. Its single cubic has horizontal and vertical endpoint tangents and rounds the turn, yet is accepted unconditionally at the depth limit even if the explicit corner sample fails the tolerance check.
- evidence: read
- severity: medium
- size: function
- cause: recursion cutoff bypasses the error check and has no source-geometry fallback
- confidence: sure

## Simplifying a selected span can transfer an interior corner spec to its starting anchor
- where: packages/geom/src/paths/simplifyPath.ts:148 (fitStops)
- scenario: On M0 -20 L0 0 L0 0 L10 0 L20 0, select from the first (0,0) through the end and give only the second (0,0) a positive-radius corner spec. The zero-length initial run is skipped and its interior stop's corner spec is copied to the surviving starting anchor. The simplified path can round the previously sharp joint with the incoming unselected segment even when the fit tolerance is much smaller than the corner radius.
- evidence: read
- severity: low
- size: function
- cause: skipped coincident runs merge their corner metadata into the selected span endpoint
- confidence: sure

## Schneider fitting's collinear-input guarantee fails for a stroke that doubles back
- where: packages/geom/src/paths/schneiderFit.ts:12 (schneiderFit)
- scenario: Fit the three collinear samples (0,0), (10,0), (0,0) with tolerance 0.1. The documented straight degenerate cubic between the endpoints would stay at (0,0) and miss the middle point by 10 units. The fitter instead solves positive handle lengths in the +X direction at both ends and returns a cubic that travels out and back. The public description should distinguish collinear backtracking from a straight run.
- evidence: read
- severity: low
- size: line
- cause: the documented collinearity guarantee ignores traversal order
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

<!-- done: 5 findings, files read: 16 -->
