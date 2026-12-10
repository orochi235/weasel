## pathIntersectsPolygon and polygonIntersectsPath answer "does this polygon meet this path" differently for open lines
- where: packages/geom/src/pathHitTest.ts:285 (pathIntersectsPolygon)
- scenario: path `M 0 0 L 100 0` (a single straight line; its flattened run has 4 numbers, so `regionSubpaths` leaves it open even under openFill `'close'`), polygon a triangle straddling the line. `polygonIntersectsPath(poly, path)` → true (it walks open runs via `anyOpenEdgeCrossesPolygon`); `pathIntersectsPolygon(path, poly)` → false, since `closedSubpaths` is empty and it returns false at once. The same holds for any open polyline under openFill `'none'`, and for `pathIntersectsRect`. One question, two answers depending on argument order.
- evidence: read
- severity: medium
- fix: packages/geom/src/pathHitTest.ts
- size: function
- cause: open runs dropped by closedSubpaths in one direction only
- confidence: likely

## A bare moveTo leaves a one-point open run that the lasso tests treat as part of the shape
- where: packages/geom/src/pathSubpaths.ts:44 (flatten, case PATH_M) and :77
- scenario: path `M 0 0 L 10 0 L 10 10 Z M 500 500` (a trailing or repeated `M` with no segment after it, which draws nothing). `flatten` pushes `[500, 500]` into `open`. `polygonContainsPath(lasso, path)` with a lasso around the drawn triangle → false, because the undrawn point at (500, 500) is outside; `polygonIntersectsPath` with a lasso around (500, 500) only → true via `anyVertexInPolygon(open, …)`. Should ignore a subpath with no segment.
- evidence: read
- severity: low
- fix: packages/geom/src/pathSubpaths.ts
- size: line
- cause: M with no following segment kept as a run
- confidence: likely

## flatSubpaths' per-path cache grows one entry per distinct tolerance, with no bound
- where: packages/geom/src/pathSubpaths.ts:19 (flatSubpaths)
- scenario: a caller passing a zoom-derived `flattenTolerance` (e.g. `0.5 / zoom`, as `{ px }` tolerances elsewhere in the engine are resolved) to `strokeHitTest`/`pathContainsPoint` on a long-lived path adds a full flattened copy to that path's Map at every zoom level it is hit-tested at; nothing evicts them while the path lives. No such caller in the tree today (grep), so only public-API callers reach it.
- evidence: read
- severity: low
- size: function
- cause: cache keyed by unbounded float key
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

<!-- done: 3 findings, files read: 14 -->
