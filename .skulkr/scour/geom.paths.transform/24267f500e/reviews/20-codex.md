## A one-point stroke disappears at its tween endpoint
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Morph a line into `M20 20 L20 20` displayed with a round stroke cap → at(1) has no commands, so the target dot disappears instead of rendering at (20,20). The cubic reader can retain this stroke as one degenerate segment with keepDots, but the tween reads both shapes with the default that omits dots.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tween uses the cubic reader's dot-dropping default
- confidence: sure

## A doubling-back cubic misses cuts at the ends of its overlap
- where: packages/geom/src/paths/straightOverlaps.ts:39 (curvedOverlapCuts)
- scenario: A horizontal cubic with x controls [0, 30, 30, 0] runs out to x=22.5 and doubles back. An edge from x=10 to x=30 on the same horizontal line shares [10, 22.5] with both passes. The cubic survives mergeRegion's straightening because its chord has zero length. Neither cubic endpoint is on the line segment, and only one line endpoint is on the cubic, so sharedStretch returns null and no cuts are made. The line needs a cut at x=22.5 and the cubic needs a cut on each pass through x=10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlap detection checks authored endpoints only
- confidence: sure

## A tangent cubic endpoint is classified as a crossing
- where: packages/geom/src/paths/straightCubic.ts:89 (lineCurveCrossings)
- scenario: Compare a horizontal segment from (0,0) to (20,0) with `M5 0 C8 0 12 5 15 10`. The cubic starts in the interior of the line and leaves with a horizontal tangent. The endpoint and next bound have zero and positive signed distance respectively, so crossingsAmong receives a crossing at (5,0). Its contract leaves out touching curves and counts endpoint meetings at an angle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: endpoint test checks the interior side and ignores the endpoint tangent
- confidence: sure

## A nonuniform affine can pass the symmetry check for a rounded path
- where: packages/geom/src/paths/symmetryPairing.ts:46 (cornerLands)
- scenario: Apply x'=2y, y'=x/2 to a 20-by-10 rectangle built as a closed polygon with the same circular corner radius at all four anchors. This map permutes the anchors and has determinant -1, so anchorSymmetry accepts it. The map stretches each circular corner into an elliptical one, so the rounded outline is not its own image.
- evidence: read
- severity: low
- fix:
- size: function
- cause: corner comparison uses determinant magnitude as the only scale check
- confidence: sure

## Coincident smooth spiro points introduce a sharp corner
- where: packages/geom/src/paths/spiro.ts:109 (sides)
- scenario: Drag one smooth control point onto its smooth neighbor in an open spiro curve so the points are (0,0), (50,0), (50,0), (50,50). Each copy sees the intervening zero-length segment as a missing side. The solver gives the two remaining spans independent zero-curvature end conditions, producing a right-angle joint between straight spans where the smooth controls call for a continuous tangent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-length span disconnects the continuity equations
- confidence: sure

## Deleting an inserted anchor cannot restore a cubic with a short positive handle
- where: packages/geom/src/paths/spanFit.ts:77 (fitSpan)
- scenario: Split the cubic with controls (0,0), (0,0.00005), (70,30), (100,0) at t=0.5 and delete the resulting anchor. The left split handle has nonzero length, so deletion does not try the zero-vector case, and the tangent fitter floors the replacement handle at 0.0001. Even with the exact implied split parameter, the original cubic cannot come back as promised.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/schneiderFit.ts
- size: function
- cause: exact recombination goes through a constrained approximate fit
- confidence: sure


## Reversal can activate a corner spec that the original outline never drew
- where: packages/geom/src/paths/winding.ts:146 (reversePath)
- scenario: Give the initial move of `M0 0 L0 0 L20 0 L20 20 L0 20 Z` a round corner with radius 4. The zero-length first line leaves no outgoing tangent at that anchor, so the original seam stays square. Reversal turns that first line into the implicit close, giving `M0 0 L0 20 L20 20 L20 0 L0 0 Z`. The corner reader treats the last anchor as the seam's twin and now sees two perpendicular tangents, so the reversed outline cuts the corner and loses fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reversal turns an interior zero-length edge into a closing seam alias
- confidence: sure

## A resize can invalidate the stored spiro point indices
- where: packages/geom/src/paths/spiroPath.ts:124 (spiroToPath)
- scenario: Create a closed spiro contour through (0,0), (40,30), and (40,0), with the first two points smooth and the last point right. The last point is reached by a cubic and leaves by the straight close. Fit the resulting path to a zero-width rectangle. The last cubic now ends on the first point, and pathToAnchors folds its end into the start. The stored index of that last spiro point is now out of range, so spiroContoursOf returns null and the shaped path can no longer be opened as a spiro contour.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/transformPath.ts
- size: design
- cause: metadata uses decoded indices whose count can change during a transform
- confidence: sure

## Files read

packages/geom/src/paths/snipPath.ts
packages/geom/src/paths/spanFit.ts
packages/geom/src/paths/spiro.ts
packages/geom/src/paths/spiroPath.ts
packages/geom/src/paths/splitByClosure.ts
packages/geom/src/paths/splitSubpaths.ts
packages/geom/src/paths/straightCubic.ts
packages/geom/src/paths/straightOverlaps.ts
packages/geom/src/paths/symmetryPairing.ts
packages/geom/src/paths/transform.ts
packages/geom/src/paths/transformPath.ts
packages/geom/src/paths/tugPathEnd.ts
packages/geom/src/paths/tweenPaths.ts
packages/geom/src/paths/winding.ts
packages/geom/src/paths/zigzagPath.ts

<!-- done: 8 findings, files read: 15 -->
