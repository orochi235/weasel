## Joining paths omits implicit start points when choosing the coordinate frame
- where: packages/geom/src/paths/pathOrigin.ts:158 (joinedOrigin)
- scenario: Join an empty originless path and a polygon whose only command is L, with origin (20000,0) and endpoint offset (-19999,0). The stored endpoint is at (1,0), so the frame stays at zero even though the synthesized M is at (20000,0). A fractional origin such as 20000.0003 rounds when that M is stored, moving the start despite the documented frame-selection rule.
- evidence: read
- severity: low
- fix:
- size: function
- cause: frame selection scans explicit coordinates only
- confidence: sure

## Resampling can erase a sharp bend even when the requested tolerance cannot be met
- where: packages/geom/src/paths/resamplePath.ts:242 (fitPiece)
- scenario: Resample an open polyline with legs of 100 and 200 units meeting at a right angle, with count 2, keepCorners false and tolerance 0.001. The bend is at one third of the run, so none of the six rounds of midpoint splitting puts an endpoint there. The last piece spanning the bend has opposing axis constraints on its two ends and is emitted even if the bend sample fails the tolerance check. The original joint should remain available as a split point when a single cubic cannot fit through the bend.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-depth midpoint subdivision accepts unchecked terminal pieces
- confidence: likely

## Reach skips a distinct nearby stroke when both positions are exactly representable
- where: packages/geom/src/paths/reachPath.ts:187 (alreadyTouching)
- scenario: Reach tangentially from the end of M9990 0 L10000 0 toward the vertical segment M10000.0009765625 -1 L10000.0009765625 1. These builder coordinates are exact Float32 values, one stored step apart in x. The summed spacing budget exceeds the gap, so the first positive intersection is discarded as an existing touch and the operation returns null. The endpoint and the vertical stroke are disjoint in their stored geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: summed coordinate spacing used as geometric contact tolerance
- confidence: sure

## Simplification drops a corner shape chosen before setting its radius
- where: packages/geom/src/paths/simplifyPath.ts:121 (breaksOf)
- scenario: Draw equally spaced collinear anchors at (0,0), (10,0), and (20,0), then use withCorner to give the middle anchor a corner shape at radius zero. Simplification can replace the run with one line, removing the stored choice along with the anchor. A configured corner should stay available for a later radius edit, as a positive-radius corner does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: retention checks visible radius instead of stored corner spec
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
<!-- done: 4 findings, files read: 16 -->
