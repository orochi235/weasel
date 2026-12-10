## Flattened subpaths retain every zoom tolerance for a live path
- where: packages/geom/src/pathSubpaths.ts:20 (flatSubpaths)
- scenario: A view repeatedly hit-tests the same long-lived Bézier path with a tolerance derived from continuously changing zoom. Each distinct tolerance retains its full flattened arrays for the lifetime of the path, so repeated zooming grows the cache without a bound.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded per-path tolerance map
- confidence: sure

## Whole-outline traversal visits closed contours before earlier open contours
- where: packages/geom/src/outlineSegments.ts:73 (someFlatEdge)
- scenario: Walk `M0 0 L10 0 M20 0 L30 0 L30 10 Z` with no span and a visitor that records the first segment then returns true. It records the segment starting at (20,0), although someSegment documents authored subpath order and the first segment starts at (0,0).
- evidence: read
- severity: medium
- fix: packages/geom/src/pathSubpaths.ts
- size: function
- cause: traversal groups runs by closure
- confidence: sure

## A rectangle span visits an excluded corner as a zero-length edge
- where: packages/geom/src/outlineSegments.ts:89 (someRectEdge)
- scenario: For a rect, span from (run 0, segment 0, t 1) to (run 0, segment 1, t 0) represents zero distance at the shared corner. A visitor returning true at that corner is invoked and makes someSegment return true. The polygon-span implementation skips this empty interval.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty edge check applies only to same-segment spans
- confidence: sure

## Nearest-path queries can return a close command on a move-only contour
- where: packages/geom/src/nearest.ts:161 (nearestOnPath)
- scenario: Query at (0,0) on `M0 0 Z M100 100 L110 100`. The degenerate close of the first contour wins with distance zero, even though a move-only contour draws no segment and the nearest drawn segment starts at (100,100).
- evidence: read
- severity: low
- fix:
- size: function
- cause: close commands treated as drawable without a preceding segment
- confidence: sure

## A concave lasso rejects an open path because it tests an invented closing edge
- where: packages/geom/src/pathHitTest.ts:330 (polygonContainsPath)
- scenario: Use the lasso vertices (0,0), (10,0), (10,10), (7,10), (7,3), (3,3), (3,10), (0,10). An unfilled open path `M1 8 L1 1 L9 1 L9 8` is entirely inside it. The function returns false because it tests the undrawn line from (9,8) to (1,8) across the notch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open runs passed to closed-edge intersection test
- confidence: sure

## Filled containment rejects rectangles that enclose a redundant nonzero contour
- where: packages/geom/src/pathHitTest.ts:244 (pathContainsRect), packages/geom/src/pathHitTest.ts:280 (pathContainsPolygon)
- scenario: Under nonzero fill, nest a same-direction square from (4,4) to (6,6) inside a square from (0,0) to (10,10). The region from (2,2) to (8,8) is entirely filled. Both containment APIs reject it because its interior contains vertices of the inner contour, whose winding step does not create a hole.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: authored contours assumed to bound unfilled area
- confidence: sure

## Filled overlap detects contours whose fill cancels completely
- where: packages/geom/src/pathHitTest.ts:248 (pathIntersectsRect), packages/geom/src/pathHitTest.ts:285 (pathIntersectsPolygon), packages/geom/src/pathHitTest.ts:340 (polygonIntersectsPath)
- scenario: Build two coincident squares under evenodd fill. Point containment correctly reports an empty fill. A rectangle or lasso that encloses both squares nevertheless reports overlap through the contour-vertex shortcut, even for polygonIntersectsPath with filled left at true and no stroke under consideration.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: authored edges treated as boundaries of the effective fill
- confidence: sure

## Polygon containment excludes shared boundaries that the rectangle fast path includes
- where: packages/geom/src/pathHitTest.ts:240 (pathContainsRect), packages/geom/src/pathHitTest.ts:277 (pathContainsPolygon)
- scenario: Test the region from (2,2) to (10,8) against a square from (0,0) to (10,10). Both containment APIs return true for a RectPath but false for the equivalent closed PolygonPath because corners on its right edge fail the ray test. The inner region is fully contained, including its shared edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: half-open ray test used for inclusive region containment
- confidence: sure

## A distant perpendicular probe produces NaN for a tiny horizontal segment
- where: packages/geom/src/points2.ts:52 (segmentT), packages/geom/src/points.ts:99 (segmentT)
- scenario: For a segment from (0,0) to (1e-160,0) and probe (5e-161,1e155), the square underflow fallback divides the perpendicular displacement by 1e-160, then multiplies Infinity by a zero direction component. The returned parameter is NaN instead of 0.5, and the nearest point and distance also become NaN. The array implementation has the same arithmetic.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projection rescales inactive components
- confidence: sure

## Differentiating large finite coefficients can hide both roots
- where: packages/geom/src/polyRoots.ts:17 (polynomialRoots01)
- scenario: Coefficients [2e307, -1.2e308, 1.2e308] define a polynomial that is positive at 0 and 1 and negative at 0.5, with two roots in the interval. The derivative's linear coefficient overflows, so its computed turning point is 0 and the solver returns no roots.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unscaled derivative coefficient multiplication
- confidence: sure

## Cubic nearest point falls back to the first endpoint when squared distances overflow
- where: packages/geom/src/nearest.ts:62 (nearestOnCubic)
- scenario: Use the horizontal cubic with x controls 0, 1e160, 2e160, 3e160, all y zero, and probe (1e160,1e155). The true minimum is around t = 1/3 with representable distance 1e155. Every squared sample and refined distance is Infinity, so none beats the initial candidate at t = 0.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unscaled squared-distance comparison
- confidence: sure

## Trimmed outline traversal drops a nonempty curve span when its endpoints project to one chord endpoint
- where: packages/geom/src/outlineSegments.ts:40 (someSegment)
- scenario: Trim `M0 0 Q10.4 0.1 10 0` from t = 0.97 to t = 0.99 with tolerance 0.5. The quadratic flattens to one horizontal chord. Both exact trim points have x greater than 10 and project onto the chord's final endpoint, so their flattened lengths are equal and the visitor receives nothing. The actual span has distinct endpoints and a stroke probe at either should hit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected chord distance used to decide whether a curve span is empty
- confidence: sure

## A lasso misses a stroke lying entirely on its right edge
- where: packages/geom/src/pathHitTest.ts:353 (polygonIntersectsPath)
- scenario: Lasso a square from (0,0) to (10,10) with an unfilled path `M10 2 L10 8` along its right edge. The endpoints fail the half-open point-in-polygon test, the shared edge fails the single-crossing test, and the function returns false although the open line touches the closed lasso along its entire length.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlap check combines half-open containment with a crossing-only predicate
- confidence: sure

## Files read

packages/geom/src/nearest.ts
packages/geom/src/niceStep.ts
packages/geom/src/openFill.ts
packages/geom/src/outlineSegments.ts
packages/geom/src/outputGrid.ts
packages/geom/src/path.ts
packages/geom/src/pathHitTest.ts
packages/geom/src/pathSubpaths.ts
packages/geom/src/pbt.fixture.ts
packages/geom/src/place.ts
packages/geom/src/points.ts
packages/geom/src/points2.ts
packages/geom/src/polyRoots.ts
packages/geom/src/polyline.ts

<!-- done: 13 findings, files read: 14 -->
