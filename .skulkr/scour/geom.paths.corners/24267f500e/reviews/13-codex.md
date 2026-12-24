## A corner cut at an explicit closing line can inherit the closing endpoint's color
- where: packages/geom/src/paths/corners.ts:300 (emitContour)
- scenario: Give M0 0 L100 0 L100 100 L0 100 L0 0 Z different per-anchor colors at the move and last line endpoint, then round the first corner by 10. The closing line now emits its endpoint at (0,10), part of the first anchor's cut, with the last line's source index. The cut's other points use the first source index, so remapPerAnchor introduces a color change across the rounded corner despite the documented single owner for all cut points.
- evidence: read
- severity: medium
- size: line
- cause: trimmed closing line endpoint keeps its explicit source
- confidence: sure

## Crossing refinement reports a chord intersection between disjoint curves
- where: packages/geom/src/paths/crossingsAmong.ts:292 (refine)
- scenario: With x linear in the parameter, compare the quadratic y = 0.000000012 * x * (100 - x) on x = 25 to 75 with that same quadratic plus 0.00001 + 0.0000003 * x on x = 0 to 100, elevated to cubics. Their chords cross at x = 41⅔, and both cubics pass the flatness test at this scale. The actual curves have strictly positive separation throughout their common x range. Even if Newton fails to find a root, the original chord guess is accepted because its curve gap is smaller than reach. This supplies an intersection to callers that split outlines at crossings.
- evidence: read
- severity: low
- size: function
- cause: proximity used as proof of an intersection
- confidence: sure

## The drape overlay bridges across a corner added to the live geometry
- where: packages/geom/src/paths/drape.ts:219 (drapeBand)
- scenario: Measure the open polyline (0,0), (50,0), (50,50) before rounding, then call drapeBand with the same anchors and a live round radius of 10 at the middle anchor, as allowed by its separate measured and live geometry inputs. The initial measurement has only bare runs, so the overlay samples only the middle third of each live segment and omits both half-cuts. The polyline bridges the rounded portion with a straight chord. With an influence radius of 5 centered on that anchor, most of the overlay lies off the drawn stroke.
- evidence: read
- severity: medium
- size: function
- cause: bare-to-cut mapping discards both live half-cuts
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
<!-- done: 3 findings, files read: 9 -->
