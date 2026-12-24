## A closing corner can render while cornerAt reports it absent
- where: packages/geom/src/paths/cornerSpec.ts:20 (cornerAt)
- scenario: Set a positive radius through the last L of an explicitly closed rectangle whose last L returns to M. The cut appears at the first vertex and cornerFrameAt finds it under either index, but cornerAt returns null at the first index. Querying the cut should honor the same alias as rendering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct slot lookup bypasses closing alias resolution
- confidence: sure

## Drape preview skips rounded corners added to the live geometry
- where: packages/geom/src/paths/drape.ts:219 (drapeBand)
- scenario: Measure an open three-anchor right angle with a sharp middle anchor. Pass the same anchors with a round radius on the middle anchor as the live geometry. With a band covering both segments, both measured segments lack cutParts, so the preview samples only the middle third of each live segment. It skips both halves of the round corner and bridges between samples with a straight chord. The band should follow the live arc.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bare-to-cut parameter mapping drops newly drawn half-cuts
- confidence: sure

## Intersecting chords produce a crossing between disjoint cubics
- where: packages/geom/src/paths/crossingsAmong.ts:293 (refine)
- scenario: Compare the cubic with controls (0,0), (1000,.002), (2000,.002), (3000,0) against (1000,-.0001), (1300,.0002), (1700,-.0002), (2000,.0001). The first stays at or above .00133 throughout the second's x range, and the second stays below .0002. Both pass the pair's .003 flatness test and their chords cross at x=1500. At that guess the gap is .0015, already smaller than the .012 acceptance radius. Refinement therefore returns a crossing even if it cannot improve the guess. Disjoint SVG curves should produce no crossing.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: residual threshold accepts a chord guess without a curve intersection
- confidence: sure

## A rounded seam assigns the incoming cut point to a different source anchor
- where: packages/geom/src/paths/corners.ts:300 (emitContour)
- scenario: Give the first M and the final L of an explicitly closed square different vertex colors, then round the first vertex. The endpoint of the shortened closing line is now the incoming point of the first corner's arc, but it inherits the final L's color while the arc's other points inherit the first anchor's color. The source map promises that points added by the cut belong to the corner's anchor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closing command source takes precedence over the cut owner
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
packages/geom/src/paths/drapeGeometry.ts

<!-- done: 4 findings, files read: 9 -->
