## A trimmed stroke can miss its exact Bézier endpoint
- where: packages/geom/src/outlineSegments.ts:59 (someSegment)
- scenario: Flatten `M0 0 Q-2 4 10 0` at tolerance 5 and hit-test a span from t=1/8 to t=1. The head is (-0.28125, 0.875), whose projection clamps to zero on the flattened chord. The walker starts at (0,0) because the projected cut equals the chord start, so a threshold-0.1 hit-test at the exact head misses.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strict chord-length comparisons discard exact trim points at clamped projections
- confidence: sure

## A cancelled fill contour still hits when the query touches it at a vertex
- where: packages/geom/src/pathHitTest.ts:89 (pathContainsPoint)
- scenario: Put two identical closed squares from (0,0) to (10,10) in one even-odd path. A point at (0,5) hits despite the empty fill. A query rect at (-2,4) of size 2 by 2 also hits through its corners, while a rect at (-2,4) of size 4 by 2 returns false through the resolved-ring branch. Both should miss the empty fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: authored-edge shortcut bypasses fill-rule cancellation
- confidence: sure

## A line-shaped containment query can cross a hole and still count as contained
- where: packages/geom/src/pathHitTest.ts:166 (fillContains)
- scenario: Use an even-odd square from (0,0) to (20,20) with a square hole from (8,8) to (12,12). The query rect {x:4,y:10,width:12,height:0} returns true because its endpoints lie in the fill and its region has no open interior. Its middle passes through the hole and should fail. The same issue applies to a two-vertex polygon query.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an area-only contour probe is used for a segment query
- confidence: sure

## A lasso can report full containment when its interior hole excludes part of a filled shape
- where: packages/geom/src/pathHitTest.ts:264 (polygonContainsPath)
- scenario: Draw a lasso around a square from (0,0) to (20,20), traverse to (8,8), trace an inner square to (12,12), and retrace the connector. Its even-odd interior has a hole. A filled rect from (4,4) to (16,16) passes the outline-only check although its center lies in the excluded hole. The outline-only result is appropriate for filled:false.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: containment checks only the shape edges
- confidence: sure

## A backwards query rectangle hits a polygon and misses the equivalent rect
- where: packages/geom/src/pathHitTest.ts:214 (pathIntersectsRect)
- scenario: Query {x:12,y:2,width:-4,height:4} against a shape spanning (0,0) to (10,10). The polygon branch normalizes the query to x=8..12 and reports the overlap. The rect branch compares directly against x=12 and reports no intersection. The documented rectRegion convention supports specifying the opposite corner by a negative extent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inconsistent extent normalization in the rectangle fast path
- confidence: sure

## Changing the default open fill leaves previously resolved hit-test geometry stale
- where: packages/geom/src/openFill.ts:7 (setDefaultOpenFill)
- scenario: Build a nonzero path with a closed outer square (0,0)..(20,20), a same-winding closed square (3,3)..(5,5), and a reverse-winding open square (12,12)..(14,14), omitting openFill. With the default set to none, query whether the path contains the rect (2,2)..(18,18). The same-winding contour triggers fill resolution, which caches just the outer boundary and returns true. Switch the default to close and repeat against the same path. The query still returns true from the cached boundary although the open square now cuts a hole.
- evidence: read
- severity: medium
- fix: packages/geom/src/resolvedFill.ts
- size: function
- cause: resolved rings are cached by path and tolerance without the effective open-fill rule
- confidence: sure

## Flat outline runs lose the authored close on two-vertex contours
- where: packages/geom/src/pathSubpaths.ts:105 (flatten)
- scenario: Flatten M0 0 L10 0 Z. The authored-order flatRuns result marks the run open, so someSegment visits only the outward edge even though its contract includes closing edges. The span-based walker and the path length table retain the return edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fill eligibility is reused as the authored outline closure flag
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
