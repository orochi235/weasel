## A bare moveTo becomes a one-point open run that lasso tests treat as part of the shape
- where: packages/geom/src/pathSubpaths.ts:43 (flatten, `case PATH_M` / final `open.push`)
- scenario: path `M0 0 L100 0 L100 100 Z M500 500` (a trailing or stray `M`, common in imported SVG and after `close().moveTo(...)`). `flatten` pushes `[500, 500]` as an open run. `regionSubpaths` leaves it in `open` (length < 6). `polygonIntersectsPath` (pathHitTest.ts:350) runs `anyVertexInPolygon(open, …)`, so a lasso drawn around (500, 500) alone, where nothing is drawn, reports a hit. `polygonContainsPath` (pathHitTest.ts:318) needs every vertex of `[...closed, ...open]` inside the lasso, so a lasso around the whole drawn square answers false because the invisible point is outside it. Expected: a subpath with no segment draws nothing and should not count in either test.
- evidence: read
- severity: medium
- fix: packages/geom/src/pathSubpaths.ts
- size: line
- cause: single-point subpaths kept as open runs
- confidence: sure

## pathContainsRect rejects a rect flush with a polygon's corner, which the same RectPath accepts
- where: packages/geom/src/pathHitTest.ts:236 (pathContainsRect)
- scenario: polygon square `M0 0 L10 0 L10 10 L0 10 Z`, rect `{x:0, y:0, width:5, height:5}`. All four corners pass `pathContainsPoint` (half-open crossing test counts (0,0) as inside), but `anyVertexInRect` uses the inclusive `rectContainsPoint`, so path vertex (0,0) on the rect's corner makes it return false. For the same shape as a `RectPath` `{x:0,y:0,width:10,height:10}`, the rect branch returns true. `pathContainsPolygon` has the same problem: `anyVertexInPolygon` combined with a boundary vertex. Expected: one answer for one shape. A vertex lying on the rect's boundary leaves no part of the rect unfilled, so only vertices strictly inside should disqualify.
- evidence: read
- severity: low
- fix: packages/geom/src/pathHitTest.ts
- size: function
- cause: inclusive vertex-in-rect test used as a hole detector
- confidence: sure

## pathContainsPoint answers boundary points differently for a RectPath and the identical polygon
- where: packages/geom/src/pathHitTest.ts:68 (pathContainsPoint)
- scenario: point (10, 5) on the right edge. RectPath `{x:0,y:0,width:10,height:10}` → `rectContainsPoint` (inclusive on all four edges) → true. Polygon `M0 0 L10 0 L10 10 L0 10 Z` → crossing test skips the edge because `x >= lerp(...)` → false. The same applies to the bottom edge. `pathContainsPolygon`'s rect branch (inclusive `<=`) and its polygon branch (pathContainsPoint) disagree in the same way. This is one decision, whether a boundary point is inside, answered two ways depending on how the same shape is stored. Picking and snapping tests that convert a rect to a polygon (corners, boolean ops, transforms) change their result.
- evidence: read
- severity: low
- fix: packages/geom/src/pathHitTest.ts, packages/geom/src/box.ts
- size: function
- cause: rect fast path uses inclusive test, polygon uses half-open
- confidence: sure

## flatSubpaths keeps one flattening per distinct tolerance forever
- where: packages/geom/src/pathSubpaths.ts:19 (flatSubpaths)
- scenario: a caller that derives `flattenTolerance` from zoom (e.g. `0.5 / scale`, as the renderer's `{ px }` tolerance does) and hit-tests a long-lived path at each zoom step adds a new `Map` entry for every distinct float. The map lives as long as the path and has no cap. Expected: cap the entries (or keep only the last few) per path. In this tree no hit-test caller computes the tolerance yet, so the growth is reachable through the public option only.
- evidence: read
- severity: low
- fix: packages/geom/src/pathSubpaths.ts
- size: line
- cause: cache without a bound
- confidence: likely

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

<!-- done: 4 findings, files read: 14 -->
