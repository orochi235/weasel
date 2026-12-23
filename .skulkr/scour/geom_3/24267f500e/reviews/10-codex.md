## Canceled contours still count as point hits
- where: packages/geom/src/pathHitTest.ts:89 (pathContainsPoint)
- scenario: An even-odd path with two identical square contours has empty fill. A point halfway along an edge still hits because the first contour returns true before parity can cancel it. A query rectangle touching the square with a corner also hits through fillMeets, while a rectangle containing the same square with no corners on it misses via the resolved rings.
- evidence: read
- severity: medium
- size: function
- cause: raw contour boundary accepted before fill resolution
- confidence: sure

## Trimmed stroke can start at a flattened vertex instead of the requested curve point
- where: packages/geom/src/outlineSegments.ts:59 (someSegment)
- scenario: Flatten a quadratic from (0,0) through (-10,10) to (10,0) with tolerance 100 and trim from t=0.25 to t=1. The start lies at (-3.125,3.75) and projects to the start of the sole chord. The strict comparison uses the chord's (0,0) instead, so a narrow stroke hit at the visible trim start misses.
- evidence: read
- severity: medium
- size: function
- cause: chord endpoint tie discards the exact trim point
- confidence: sure

## A line-shaped containment query can cross a hole and still count as contained
- where: packages/geom/src/pathHitTest.ts:166 (fillContains)
- scenario: For an even-odd square from (0,0) to (20,20) with a square hole from (8,8) to (12,12), ask pathContainsRect about {x:2,y:10,width:16,height:0}. Both line endpoints are filled, but the middle crosses the hole. The query has no open interior, so the contour-entry and interior-point checks both let it pass.
- evidence: read
- severity: medium
- size: function
- cause: containment skips the interior of one-dimensional queries
- confidence: sure

## Resolved hit-test rings can survive a change to the default open fill
- where: packages/geom/src/pathHitTest.ts:169 (fillContains)
- scenario: Set the default to close and use an even-odd path with a closed outer square from (0,0) to (20,20), a closed inner square from (3,3) to (5,5), and a coincident open square. Ask whether it contains the rectangle from (2,2) to (14,14). The coincident squares cancel, and the call caches the resolved outer ring. Switch the default to none and repeat with the same path and tolerance. Now the closed inner square cuts a hole, but the cached ring still says the rectangle is contained.
- evidence: read
- severity: medium
- fix: packages/geom/src/resolvedFill.ts
- size: function
- cause: resolved-fill cache key omits effective open-fill policy
- confidence: sure

## A lasso can enclose a path outline while missing some of its fill
- where: packages/geom/src/pathHitTest.ts:265 (polygonContainsPath)
- scenario: Use an even-odd lasso that traces an outer square, traverses a bridge to a smaller square, traces that square, then retraces the bridge. A filled rectangle strictly inside the outer square and surrounding the smaller square passes the outline-only test. The rectangle paints across the lasso's hole, so only its unfilled outline should pass.
- evidence: read
- severity: low
- size: function
- cause: checks the target outline without checking enclosed lasso exclusions
- confidence: sure

## Grid alignment keeps coordinate literals in its return type after changing their values
- where: packages/geom/src/outputGrid.ts:23 (alignToGrid)
- scenario: Pass a constant pose {x: 1, y: 1} as const with pitch 4 and origin (0,0). TypeScript allows assigning the result's x to a variable of type 1, but the result contains 0. The generic return type promises the original coordinate refinements even though alignment overwrites both fields.
- evidence: read
- severity: low
- size: design
- cause: generic return type preserves overwritten coordinate refinements
- confidence: sure

## A line-shaped marquee misses an overlapping open path
- where: packages/geom/src/pathHitTest.ts:178 (fillMeets)
- scenario: Test the open path M0 0 L10 0 against {x:3,y:0,width:4,height:0} with pathIntersectsRect. The marquee lies on the stroke centerline, but neither path endpoint is in the marquee and segmentsCross deliberately excludes collinear overlap. A rectangle path for the same horizontal line hits via the AABB branch.
- evidence: read
- severity: low
- fix: packages/geom/src/hitRegion.ts
- size: function
- cause: region intersection uses a single-crossing predicate for collinear edges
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

<!-- done: 7 findings, files read: 13 -->
