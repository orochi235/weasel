## A stray `M` (a moveTo no segment follows) counts as a vertex in the lasso tests
- where: packages/geom/src/pathSubpaths.ts:46 (flatten), packages/geom/src/pathHitTest.ts:347 (polygonIntersectsPath), packages/geom/src/pathHitTest.ts:308 (polygonContainsPath)
- scenario: path `M 500 500 M 0 0 L 10 0 L 10 10 Z` (or a trailing `M 500 500` left after deleting a subpath's segments, common in imported SVG). `flatten` pushes `[500, 500]` as a one-point open run (on the next `M`, or at the end). `polygonIntersectsPath` with a lasso drawn around (500, 500) only, far from the drawn square, answers true through `anyVertexInPolygon(open, …)`; `polygonContainsPath` with a lasso around the square alone answers false, because the invisible point is outside. A moveTo with no segment draws nothing (canvas and SVG alike), so neither test should see it.
- evidence: read
- severity: low
- fix: packages/geom/src/pathSubpaths.ts
- size: line
- cause: one-point runs kept as open subpaths
- confidence: sure

## `pathContainsRect` / `pathContainsPolygon` / `pathContainsPoint` answer a RectPath and the identical polygon path differently on the boundary
- where: packages/geom/src/pathHitTest.ts:229 (pathContainsRect), packages/geom/src/pathHitTest.ts:268 (pathContainsPolygon), packages/geom/src/pathHitTest.ts:62 (pathContainsPoint)
- scenario: `RectPath {x:0,y:0,width:100,height:100}` and the polygon `M0 0 L100 0 L100 100 L0 100 Z`. For `rect = {x:0,y:0,width:50,height:50}` (flush with the shape's top-left from inside, as a snapped marquee or child box is) the RectPath answers contained (inclusive comparisons), while the polygon answers false: vertex (0,0) lies in the rect under the inclusive `rectContainsPoint` (`anyVertexInRect`), and the rect's left edge meets the path's top edge at a shared endpoint, which `segmentsCross` counts. A rect flush with the right or bottom edge fails even earlier, because the polygon branch of `pathContainsPoint` is half-open (x = 100 is outside) while the rect branch is inclusive. The same shape gets two answers depending only on which `Path` kind holds it.
- evidence: read
- severity: low
- fix: packages/geom/src/pathHitTest.ts
- size: function
- cause: inclusive rect branch vs half-open/touch-counting polygon branch
- confidence: sure

## `flatSubpaths`' per-path cache holds one entry per tolerance ever asked, with no bound
- where: packages/geom/src/pathSubpaths.ts:19 (flatSubpaths)
- scenario: a caller that scales `flattenTolerance` with the view (`0.5 / zoom`, the natural way to keep hit accuracy constant on screen) calls `pathContainsPoint` / `strokeHitTest` during a zoom. Every distinct zoom adds a full flattened copy of the path to that path's `Map<number, FlatSubpaths>`; nothing evicts while the path object lives, so a long-lived shape accumulates one flattening per zoom level visited. No caller in the tree does this today (searched `flattenTolerance:`), but the option is public on `PathHitTestOptions` and `StrokeHitTestOptions`.
- evidence: read
- severity: low
- size: function
- cause: cache keyed by a continuous number, no cap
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

<!-- done: 3 findings, files read: 14 -->
