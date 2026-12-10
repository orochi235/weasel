## pathIntersectsRect misses an open line that polygonIntersectsPath counts as hit
- where: packages/geom/src/pathHitTest.ts:248 (pathIntersectsRect)
- scenario: Take a polygon path `M 0 0 L 100 0` (an open two-point line) and a rect `{x: 40, y: -5, width: 20, height: 10}` that straddles it. `closedSubpaths` puts the four-coord run in `open`, so `subpaths.length === 0` and the function returns false. `polygonIntersectsPath` with that rect as a polygon returns true, because it checks `open` runs as lines. So whether a region overlaps a line depends on whether the region arrives as a `Rect` or a `Point[]`. With `openFill: 'none'`, every open subpath, however many points it has, is invisible to the rect test in the same way.
- evidence: read
- severity: low
- fix: packages/geom/src/pathHitTest.ts
- size: function
- cause: rect variant checks only the region subpaths, never the open runs
- confidence: likely

## A lone trailing moveTo point counts for lasso hit tests but not for stroke hits
- where: packages/geom/src/pathSubpaths.ts:47 (flatten, PATH_M case / final push)
- scenario: Take `M 0 0 L 10 0 L 10 10 Z M 500 500` (a stray trailing `M`, common in imported SVG). `flatten` pushes `[500, 500]` as a one-point open run. In `polygonIntersectsPath`, a lasso drawn around (500, 500) and nowhere near the triangle returns true, because `anyVertexInPolygon(open, …)` matches the stray point. `polygonContainsPath` with a lasso tight around the triangle returns false, because the stray point is outside it. `someFlatEdge` / `strokeHitTest` ignore the point because it has no edges, and nothing is drawn there. So the same question, whether that point is part of the path, gets two different answers.
- evidence: read
- severity: low
- fix: packages/geom/src/pathSubpaths.ts
- size: line
- cause: a run of one point (`sub.length >= 2`) is kept as an open subpath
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

<!-- done: 2 findings, files read: 14 -->
