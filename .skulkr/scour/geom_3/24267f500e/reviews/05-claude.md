## A lone `M` (trailing moveTo, or one followed directly by another `M`) becomes an open run that the lasso tests count as drawn geometry
- where: packages/geom/src/pathSubpaths.ts:47 (flatten, `case PATH_M` and the final `if (sub.length >= 2) open.push(sub)`)
- scenario: path `M0 0 L10 0 L10 10 Z M500 500` (a trailing moveTo, common in imported SVG) flattens to closed `[[0,0,10,0,10,10]]` plus open `[[500,500]]`. `polygonIntersectsPath(lassoAround(500,500), path)` returns true through `anyVertexInPolygon(open, …)`, even though nothing is painted or stroked there. `polygonContainsPath(lassoAroundTheTriangle, path)` returns false because the stray point lies outside the lasso. The same happens for `M a M b L …`, where the first `M` is pushed as a one-point run. A moveTo that starts no segment draws nothing, so it should not be pushed. Only runs of at least two points, i.e. with at least one segment, belong in `open`.
- evidence: read
- severity: low
- fix: packages/geom/src/pathSubpaths.ts
- size: line
- cause: pushes runs with `length >= 2` (one point) instead of `>= 4`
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

<!-- done: 1 findings, files read: 14 -->
