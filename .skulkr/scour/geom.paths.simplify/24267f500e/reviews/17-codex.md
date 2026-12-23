## Reach-to-meet stops at the far edge of a stroke the end is already on
- where: packages/geom/src/paths/reachPath.ts:162 (crossingPieces)
- scenario: Reach the last end of `M0 0 L10 0` in tangent mode against `M5 0 L30 0` and a vertical stroke at x=40. The overlap contributes hits at x=10 and x=30. Only the former is recognized as an existing contact, so the tool extends to x=30, where it leaves the stroke it was already touching. The first new contact is x=40.
- evidence: read
- severity: medium
- fix: packages/geom/src/intersect/segmentIntersections.ts
- size: design
- cause: overlap exit treated as contact entry
- confidence: sure

## Reach-to-meet skips a distinct nearby stroke with long segments
- where: packages/geom/src/paths/reachPath.ts:188 (alreadyTouching)
- scenario: Reach the end of `M-10 0 L0 0` along +X against `M-10000 -10000 L10000 9999.9990234375`. The boundary crosses the extension about 0.00049 units ahead. Its endpoint coordinates supply roughly 0.001 units of Float32 spacing on both axes. The crossing and the closest point on the stroke both pass the existing-contact tolerance checks, so the search returns null despite the distinct forward intersection in the stored geometry.
- evidence: read
- severity: low
- size: function
- cause: worst control-point spacing used as a contact radius
- confidence: sure

## Resampling can delete a detected spike far outside tolerance
- where: packages/geom/src/paths/resamplePath.ts:239 (fitPiece)
- scenario: Resample `M0 0 L1000 0 L1000 20 L1000 0 L100000 0` with `count: 2, keepCorners: false, tolerance: 0.5`. The first interval after six halvings still covers 1563.125 units of travel, including both sides of the spike. Its ends and both endpoint tangents are horizontal on y=0, forcing the fitted cubic onto that line. The spike's joint is included in the samples, but the depth guard accepts the fit with the tip 20 units away.
- evidence: read
- severity: medium
- size: function
- cause: depth cap bypasses the fit acceptance test
- confidence: sure

## Resampling loses source weights at an implicit restart after close
- where: packages/geom/src/paths/resamplePath.ts:67 (resamplePathTracked)
- scenario: Resample the command stream `M0 0 L0 10 Z L100 0` with spacing 50 and track per-point weights. The open horizontal line starts at the preceding subpath's stored moveto. The tracked restart and midpoint instead both take the weight at x=100 because the restart is marked as unstored and the fallback picks the endpoint. The restart should inherit the moveto weight and the midpoint should blend that weight with the endpoint's.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts
- size: function
- cause: implicit restart loses its stored pen source
- confidence: sure

## A parameter list shorter than its samples silently poisons the cubic fit
- where: packages/geom/src/paths/schneiderFit.ts:152 (fitWithTangents)
- scenario: Fit three points with `fitCubicWithTangents` and supply two parameters, as when a caller computes one cumulative value per edge and forgets to prepend zero. The options type accepts that array. The solver reads an undefined third parameter, then fallback handle selection produces arbitrary control lengths from NaN normal equations. The API should reject the mismatch or require one parameter per sample in its type.
- evidence: read
- severity: low
- size: design
- cause: unchecked parallel array lengths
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
