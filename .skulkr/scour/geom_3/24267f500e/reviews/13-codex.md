## Canceled fill contours still register as boundary hits
- where: packages/geom/src/pathHitTest.ts:89 (pathContainsPoint)
- scenario: Build two coincident 10-by-10 square subpaths with evenodd fill. Picking (0, 5) succeeds despite the empty fill, and a rectangle crossing that edge with vertices at x=-1 and x=1 misses. Move one side of the query rectangle to x=0 and its corner now registers a hit on the same canceled edge.
- evidence: read
- severity: medium
- fix: packages/geom/src/pathHitTest.ts
- size: function
- cause: raw contour boundary accepted before fill cancellation
- confidence: sure

## A trimmed curve can lose its exact start at coarse flattening
- where: packages/geom/src/outlineSegments.ts:59 (someSegment)
- scenario: Flatten the quadratic from (0, 0) through (-0.5, 1) to (1, 0) with tolerance 2, and trim it to t=0.1 through t=1. Its exact start (-0.08, 0.18) projects before the only chord and receives length zero. The walk emits the original chord from (0, 0), so a stroke hit at the trimmed start with threshold 0.05 misses.
- evidence: read
- severity: medium
- fix: packages/geom/src/outlineSegments.ts
- size: function
- cause: strict length comparisons discard exact endpoints at chord boundaries
- confidence: sure

## A zero-height containment query can cross a hole and still pass
- where: packages/geom/src/pathHitTest.ts:166 (fillContains)
- scenario: In an evenodd path with outer square (0, 0)–(10, 10) and square hole (4, 4)–(6, 6), ask whether the rectangle {x: 2, y: 5, width: 6, height: 0} is entirely contained. Its endpoints pass, and the query has no open interior, so containment succeeds despite (5, 5) being in the hole.
- evidence: read
- severity: low
- fix: packages/geom/src/pathHitTest.ts
- size: function
- cause: degenerate query edges are checked only at their vertices
- confidence: sure

## A marquee lying along an open segment can miss the segment
- where: packages/geom/src/pathHitTest.ts:178 (fillMeets)
- scenario: Intersect the open path M0 0 L10 0 with {x: 4, y: 0, width: 2, height: 0}, as with a horizontal marquee. Neither path endpoint lies inside the query and every edge test rejects collinear overlap or zero-length edges, so the shared segment from x=4 to x=6 is missed.
- evidence: read
- severity: low
- fix: packages/geom/src/hitRegion.ts
- size: function
- cause: region overlap uses single-point segment crossings
- confidence: sure

## Lasso containment can accept a filled shape covering a lasso hole
- where: packages/geom/src/pathHitTest.ts:264 (polygonContainsPath)
- scenario: Draw a lasso around a 10-by-10 square, then walk a bridge from (0, 0) to (4, 4), loop around the square from (4, 4) to (6, 6), and retrace the bridge. The evenodd lasso excludes (5, 5). A filled rect from (2, 2) to (8, 8) passes containment because each edge lies inside, even though its interior covers the excluded square.
- evidence: read
- severity: low
- fix: packages/geom/src/pathHitTest.ts
- size: function
- cause: containment checks only the shape outline
- confidence: sure

## Files read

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

<!-- done: 5 findings, files read: 13 -->
