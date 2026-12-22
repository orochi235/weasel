## A finite corner parameter can lose both endpoints
- where: packages/geom/src/paths/cornerShape.ts:203 (cornerShapePoint)
- scenario: Sample a nearly square corner with the finite parameter k=1024 and a frame with start (0,1), end (1,0), and outer (1,1). The exponent overflows, so raising each sine to the resulting zero power maps even s=0 and s=1 to (1,1). The documented endpoints are start and end.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/cornerShape.ts
- size: function
- cause: exponent overflow collapses the sine powers
- confidence: sure

## Rounding an implicit start uses two different source anchors for the same corner
- where: packages/geom/src/paths/corners.ts:271 (emitContour)
- scenario: Import M0 0 L10 0 L10 10 Z L-10 0 L-10 -10 L0 0 Z and set a round corner of radius 2 at the final explicit L0 0. The second contour starts implicitly at (0,0), and contourCuts identifies the final L as the corner owner. The generated M and the rounding cubics instead map to the L-10 0 source. With distinct vertex colors at those two source anchors, the inserted rounding geometry takes the next anchor's color.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts
- size: function
- cause: emission uses the implicit pen's fallback source for an active cut owned by the closing twin
- confidence: sure

## Encoding a straight segment as a cubic hides real crossings
- where: packages/geom/src/paths/crossingsAmong.ts:166 (split)
- scenario: Intersect M0 -0.00001 C33 0.00001 67 0.00001 100 -0.00001 with M0 0 C25 0 75 0 100 0. The first curve crosses y=0 twice. Both pieces pass the flatness test, and their parallel chords yield no candidate. Encoding the second segment as L100 0 instead finds both crossings via the line–curve branch.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/crossingsAmong.ts
- size: design
- cause: chord nonintersection rejects overlapping curve pieces
- confidence: sure

## A cubic that only touches a line is reported as a transverse crossing
- where: packages/geom/src/paths/crossingsAmong.ts:134 (lineCurveCrossings)
- scenario: Intersect the horizontal line from (0,0) to (12,0) with M0 3 C4 -1 8 -1 12 3. Its signed distance is 3(2t-1)^2, so it touches at t=0.5 and stays on the same side. The zero at the extremum is queued by both adjacent intervals and deduplicated into one crossing. The line–curve routine promises transverse roots, and growRegion treats a reported crossing as grounds to reject a contour.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/crossingsAmong.ts
- size: function
- cause: exact zero at a monotone interval boundary is accepted without checking whether the curve crosses
- confidence: sure

## Anchor-preserving contour reads drop empty sides of a rectangle
- where: packages/geom/src/paths/cubicContours.ts:56 (readCubicContours)
- scenario: Read a zero-width, 20-unit-high RectPath with keepEmpty enabled. The rectangle branch returns only the two vertical sides, losing both drawn zero-length sides. The same four sides encoded as explicit polygon lines retain all four segments with keepEmpty.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/cubicContours.ts
- size: function
- cause: rectangle conversion ignores keepEmpty
- confidence: sure

## Travel direction flips before a cubic actually reverses
- where: packages/geom/src/paths/cubicMath.ts:28 (cubicTravelAt)
- scenario: For the collinear cubic with x controls 3, -1, -1, 3 and all y coordinates zero, query t=0.4999999999. The curve is still traveling left, but its negative derivative falls below the interior threshold and the positive second derivative reports rightward travel. The derivative remains resolvably negative on this side of the reversal.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/cubicMath.ts
- size: function
- cause: a speed threshold substitutes the direction after a reversal before reaching it
- confidence: sure

## A zero-radius drape band becomes visible when coincident anchors separate
- where: packages/geom/src/paths/drape.ts:180 (drapeBand)
- scenario: Measure M0 0 L0 0 L20 0 and then draw the band on the same anchors after moving only the first anchor to (-10,0). With selection [0] and radius 0, drapeWeights gives the second anchor no influence and the band should draw nothing. The first measured segment has zero distance throughout and passes the inclusive radius check, so drapeBand draws the live 10-unit segment.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/drape.ts
- size: line
- cause: band generation lacks the zero-radius guard used by falloff
- confidence: sure

## Files read

packages/geom/src/paths/cornerShape.ts
packages/geom/src/paths/cornerSpec.ts
packages/geom/src/paths/corners.ts
packages/geom/src/paths/crossingsAmong.ts
packages/geom/src/paths/cubicContours.ts
packages/geom/src/paths/cubicMath.ts
packages/geom/src/paths/curvature.ts
packages/geom/src/paths/drape.ts

<!-- done: 7 findings, files read: 8 -->
