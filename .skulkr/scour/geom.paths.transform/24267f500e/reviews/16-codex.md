## A straight cubic that doubles back is cut on only one pass through a shared edge
- where: packages/geom/src/paths/straightOverlaps.ts:39 (curvedOverlapCuts)
- scenario: Merge contours with a horizontal cubic with x controls [0, 120, 120, 0] and another edge from x = 20 to x = 40 on the same line. The cubic crosses each end of the overlap twice. The line-only pass excludes the cubic, and sharedStretch selects a single nearest parameter on it for each end of the line. The second pass stays unsplit at those overlap boundaries, so it cannot be matched piece for piece in the merge.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: one parameter per geometric overlap endpoint
- confidence: sure

## Snipping a near-seam piece can remove a whole closed contour
- where: packages/geom/src/paths/snipPath.ts:91 (snipPathAt)
- scenario: On a closed outline with a long final edge, let cutters hit the seam at the start and hit the last edge again at t = 0.99999995. For a 1,000,000-unit edge the stops are 0.05 units apart. Both stops become 0, so a probe between them yields a full-turn removed path and no kept run instead of trimming only the small interval.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: fixed parameter-space seam normalization
- confidence: sure

## Span fitting refines the handles but scores them at the old sample parameters
- where: packages/geom/src/paths/spanFit.ts:77 (fitSpan)
- scenario: Delete a join between two non-co-cubic spans, such as a straight run into a bend. The split search first finds controls minimizing error at its fixed sample parameters. The last fit moves those parameters independently and can move the controls away from that minimum. The returned error then measures the new controls at the original parameters, and even the better fixed-parameter fit is discarded. This also compares the zero-handle and fitted-handle candidates using parameters other than the ones their controls were fitted against.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: fit and candidate scoring use different parameterizations
- confidence: sure

## A cubic crossing at the tip of a diagonal line can be discarded
- where: packages/geom/src/paths/straightCubic.ts:99 (lineCurveCrossings)
- scenario: A line from (0, 0) to (1, 6) ends on the interior of the cubic with controls (0, 3), (0, 5), (2, 7), (2, 9). The true crossing is (1, 6) at cubic t = 0.5. The signed-distance search finds the root, but the unit-vector projection can return 1.0000000000000002. The strict range check drops it. This is an endpoint-to-interior cut that crossingsAmong needs for joining outlines.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: strict endpoint comparison after rounded projection
- confidence: sure

## Mirror pairing can return a three-cycle even when a reciprocal pairing exists
- where: packages/geom/src/paths/symmetryPairing.ts:170 (pairAnchors)
- scenario: Give anchorSymmetry three otherwise identical vertical strokes at x = 0.6, 0.3 and -0.6, in that order, with reflection across x = 0 and tolerance 1. The strokes at ±0.6 can pair and the middle one can pair with itself. Instead assignDistinct initially pairs the first two with each other, then moves the middle one's match to the third stroke to free the first for the third. Reflecting twice advances around a three-cycle. An edit propagated through that pairing moves the wrong stroke or leaves its true reflected partner behind.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: unconstrained bijection for an involution
- confidence: sure

## Tweening drops visible stroked dots even at the exact endpoints
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween an SVG path containing M10 10 L10 10, stroked with round caps, to a path with a regular segment. At t = 0 the dot disappears, although the input draws it and the tween promises the first shape at that endpoint. This happens because pathToCubicContours defaults keepDots to false and omits the input contour before matching. No empty segment array reaches subdivideTo.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: drawable point contours omitted at input
- confidence: sure

## A spiro tolerance can pass before serialization moves the cubic outside it
- where: packages/geom/src/paths/spiroPath.ts:121 (spiroToPath)
- scenario: Solve an open two-point smooth spiro from (10000.0002, 0) to (10000.1002, 0). Its straight spiral can be fitted exactly in doubles, and default tolerance allows about 0.00001 units. With no rebasing below the origin threshold the stored cubic starts at (10000, 0), already 0.0002 units away from the spiral. The error check accepts the pre-storage fit and never measures the returned cubic.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: cubic error tested before float32 quantization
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

<!-- done: 7 findings, files read: 15 -->
