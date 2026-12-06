## mergeRegion can hang while welding paths at large coordinate-to-tolerance ratios
- where: packages/geom/src/paths/mergeRegion.ts:214 (welder)
- scenario: Merge an ordinary rectangle at x = 1000 with tolerance 1e-14. Its grid column is about 1e20, so subtracting or adding 1 rounds back to the same number. The grid loop enters and its increment never changes the column. The documented positive finite tolerance should produce a result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded floating-point grid indices used as loop counters
- confidence: sure

## Non-finite coordinates shift subsequent SVG coordinate groups
- where: packages/geom/src/paths/pathData.ts:57 (readNumbers)
- scenario: Parse `M0 0 L1e309 10 20 30`. Dropping only the overflowing x coordinate leaves three numbers, so the parser draws a fabricated line to (10,20) before stopping. The invalid pair should end the path there, without promoting its y coordinate to x.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathFromD.ts
- size: design
- cause: discarding tokens without preserving argument positions or the error boundary
- confidence: sure

## Region merging misses a crossing inside a single cubic
- where: packages/geom/src/paths/mergeRegion.ts:59 (mergeRegion)
- scenario: Merge `M0 0 C100 100 -100 100 20 0 Z`. The two halves of the cubic cross above the closing line, but crossing detection only compares different segments. The cubic is kept, reversed whole, or dropped whole. None of those decisions extracts the two lobes as simple outlines.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/crossingsAmong.ts
- size: design
- cause: intersections of a cubic with itself are excluded
- confidence: sure

## Rebuilding a merge splices corner-touching islands into one contour
- where: packages/geom/src/paths/mergeRegion.ts:347 (chain)
- scenario: Merge `M0 0 H10 V10 H0 Z M0 0 H10 V10 H0 Z M0 0 H-10 V-10 H0 Z`. Deduplication forces a rebuild. After the first square returns to (0,0), chaining takes the second island's outgoing edge and emits a single contour that revisits the shared corner. The two simple boundaries should remain separate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chaining continues past the start of a completed ring
- confidence: sure

## Invalid arc flags can silently allow later drawing commands
- where: packages/geom/src/paths/pathData.ts:74 (readArcArgs)
- scenario: Parse `M0 0 A10 10 0 0 1 20 0 10 10 0 2 1 40 0 L60 0`. The illegal second large-arc flag ends tokenization of the arc run just after the first complete group. The parser sees exactly seven arguments, issues no warning, and draws L60 0. SVG error handling should keep the first arc and stop at the invalid flag.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathFromD.ts
- size: design
- cause: the tokenizer reports a valid prefix without the error that stopped it
- confidence: sure

## Large SVG arcs can collapse to a straight line at close endpoints
- where: packages/geom/src/paths/pathFromD.ts:269 (arcToCubics)
- scenario: Parse `M0 0 A100000000 100000000 0 1 1 1 0`. The center-normalized endpoint directions have a cosine that rounds to 1, so acos returns zero and the cubic's handles have zero reach. The large-arc flag requests almost a full circle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recovering a small signed angular difference through its rounded cosine
- confidence: sure

## World-space projection distorts rounded corners under nonuniform pose transforms
- where: packages/geom/src/paths/pathInWorld.ts:67 (pathInWorld)
- scenario: Project a 100 by 100 polygon with radius-10 corners through pose transform [2,0,0,1] and an unchanged pose box. The renderer rounds before stretching, giving corner setbacks of 20 and 10. The returned path instead scales its stored corner radius by the square root of two and resolves circular corners in world space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: applying the affine to unresolved corner metadata
- confidence: sure

## Singular poses can collapse a world edit a second time
- where: packages/geom/src/paths/pathInWorld.ts:88 (worldEditToStorage)
- scenario: Use pose transform [1,0,0,0] and pass a world-space diagonal from (0,0) to (10,10). The inverse is unavailable, so storage keeps the diagonal and its bounds but also retains the collapsing transform. Drawing the returned pair produces a horizontal line at y=5 instead of the edited diagonal.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: retaining a singular frame when storing already projected geometry
- confidence: sure

## Flattening a short return curve erases its exact measured length
- where: packages/geom/src/paths/pathMeasure.ts:110 (measurePath)
- scenario: Measure `M0 0 Q0.25 0 0 0` at default tolerance. The table measures the out-and-back curve, but flattening emits coincident endpoints and pushChords skips them. measurePath returns length zero and an origin-only at query, although the curve is 0.25 units long and its halfway point is (0.125,0).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: treating an empty heading approximation as a zero-length exact path
- confidence: sure

## Nearest station can return positive distance for a point on the curve
- where: packages/geom/src/paths/pathMeasure.ts:149 (measurePath)
- scenario: Measure `M0 0 Q50 100 100 0` with flattenTolerance 100, then call nearest at (25,37.5), the point at Bézier parameter 0.25. The sole chord projects it to fraction 0.25. The first quarter of the Bézier parameter spans more than a quarter of the arc length, so pointAt maps the projected fraction to a different curve point and reports positive distance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: using the chord projection as the final nearest arc-length estimate
- confidence: sure

## Near-pill markers can still emit zero-length straight edges
- where: packages/geom/src/paths/markers.ts:80 (roundRectPath)
- scenario: Build a rounded marker at (0,0) with width 20.0000001, height 20, and radius 10. The top and bottom straight runs count as positive in doubles, but their respective tangency coordinates round to the same float32 pairs in the returned path. The samples should be coalesced where the stored straight edge has zero length.
- evidence: read
- severity: low
- fix:
- size: function
- cause: testing side length before quantizing the emitted vertices
- confidence: sure

## Region merging retains coincident edges encoded as a line and a cubic
- where: packages/geom/src/paths/mergeRegion.ts:154 (distinct)
- scenario: Merge `M0 0 H100 V100 H0 Z M0 0 C0 0 0 0 100 0 V100 H0 Z`. The two top edges trace the same line, but one is tagged as cubic and its handles differ from the line's. The other duplicate edges force a rebuild. Both top edges pass the winding probe, and the extra top edge becomes a retraced contour instead of being removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coincidence depends on segment encoding and handle positions
- confidence: sure

## Anchor drag snap geometry extends a rounded edge into its trimmed corner
- where: packages/geom/src/paths/pathAwayFromAnchors.ts:53 (pathAwayFromAnchors)
- scenario: Give `M0 0 H100 V100` a radius-10 corner at anchor 1 and drag anchor 2. The held-still horizontal run is rebuilt ending at anchor 1. Corner resolution skips the corner on this open endpoint, so the snap path exposes the horizontal segment from x=90 to x=100 that the rounded original had trimmed away.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: resolving corners after discarding spans that determine endpoint trims
- confidence: sure

## Sampling at a pen lift disagrees with the length table
- where: packages/geom/src/paths/pathMeasure.ts:238 (segmentAt)
- scenario: Measure `M0 0 H10 M100 0 H110` and request at(10), or call pointAlongPath at 0.5. The measure chooses (100,0) because it selects the latest chord starting at that length. The shared length table's pointAtLength returns (10,0), the end of the earlier run, so a station can jump across the pen lift at the very fraction used to trim the first run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: latest-start tie handling crosses discontinuous subpath boundaries
- confidence: sure

## A shallow curvature extension can start off its input point
- where: packages/geom/src/paths/pathEndExtension.ts:98 (arcPieces)
- scenario: Extend a frame at (1,1) with tangent (1,0), curvature 1e-17 and distance 1e12 in curvature mode. The turn exceeds the straight cutoff, but the center's y rounds to 1e17 and reconstructing the start from center plus radius produces y=0. The extension should start at the frame point and compute offsets from there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancellation when adding a large center and the opposite radius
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
