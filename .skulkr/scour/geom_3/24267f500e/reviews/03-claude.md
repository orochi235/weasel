## polygonContainsPath tests an open subpath's closing chord, so a lasso enclosing an unfilled open stroke misses it
- where: packages/geom/src/pathHitTest.ts:316 (polygonContainsPath)
- scenario: An unfilled open path shaped like a "C" (M 100 0 C 0 0 0 100 100 100, stroke only, default `openFill: 'close'`). A concave freehand lasso hugs the C without crossing it, so every vertex and every drawn edge is inside. `regionSubpaths` moves the run among `closed`, and `anyEdgeCrossesPolygon` then tests the implicit chord from (100,100) back to (100,0). That chord runs through the lasso's notch, so the call returns false and the shape is not selected. The comment at the end of the function admits "can only err toward false". The caller `regionTakes` (packages/core/src/core/geometry/regionHit.ts:171) uses this for `mode === 'enclosed'` and, unlike the intersect path at :174, has no way to say the shape is unfilled. The fix: test open runs with `anyOpenEdgeCrossesPolygon`, which is already in the file, and add a `filled` option matching `polygonIntersectsPath`'s so an unfilled closed-by-fill run is also checked as a line.
- evidence: read
- severity: medium
- fix: packages/geom/src/pathHitTest.ts, packages/core/src/core/geometry/regionHit.ts
- size: function
- cause: open runs checked as closed; no `filled` option
- confidence: likely

## flatSubpaths caches one flattening per distinct tolerance on each path, with no bound
- where: packages/geom/src/pathSubpaths.ts:19 (flatSubpaths)
- scenario: The per-path `Map<number, FlatSubpaths>` gains an entry for every new `tolerance` value and never evicts. A caller that ties `flattenTolerance` to zoom (e.g. `0.5 / scale` in `strokeHitTest` or `pathContainsPoint` opts, the pattern the renderer uses for drawing) keeps a full flattened copy of each hit path for every zoom level it has seen, for as long as the path lives. In-repo core callers pass the default today, so the growth needs a public-API caller.
- evidence: read
- severity: low
- size: line
- cause: cache keyed by continuous value, unbounded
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

<!-- done: 2 findings, files read: 14 -->
