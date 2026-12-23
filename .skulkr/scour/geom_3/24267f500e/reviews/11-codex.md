## Canceled contours still hit along their edges
- where: packages/geom/src/pathHitTest.ts:89 (pathContainsPoint)
- scenario: Build two coincident closed squares from (0,0) to (10,10) with evenodd fill. The interior cancels, but a point at (5,0) hits because the first contour returns immediately. A query rectangle with a corner at (5,0) also hits through the shortcut in fillMeets, although the resolved fill is empty.
- evidence: read
- severity: medium
- fix: packages/geom/src/pathHitTest.ts
- size: function
- cause: boundary accepted before fill-rule resolution
- confidence: sure

## A line-shaped containment query can cross an unfilled hole
- where: packages/geom/src/pathHitTest.ts:166 (fillContains)
- scenario: Use an evenodd square from (0,0) to (10,10) with a square hole from (4,4) to (6,6). A zero-height rectangle from (2,5) to (8,5) has both endpoints in the fill but passes through the hole. The rectangle has no open interior, so no contour enters it and the null interior point makes containment succeed.
- evidence: read
- severity: medium
- fix: packages/geom/src/pathHitTest.ts
- size: function
- cause: degenerate region checked only at vertices
- confidence: sure

## Changing the default open fill can leave containment using an old hole
- where: packages/geom/src/pathHitTest.ts:169 (fillContains)
- scenario: Use a nonzero outer square, a smaller same-direction closed square, and a disjoint reverse-direction open triangle, both within the outer square. Query a rectangle strictly inside the outer square that surrounds both inner runs. With the default set to close, the triangle cuts a hole and the query caches that resolved boundary. Set the default to none and repeat on the same path. The closed inner square still triggers fillRings, whose cache is keyed only by path and tolerance, so the stale triangular hole still rejects containment.
- evidence: read
- severity: medium
- fix: packages/geom/src/resolvedFill.ts
- size: line
- cause: resolved fill cache omits effective open fill rule
- confidence: sure

## A trim endpoint can be replaced by the coarse chord's endpoint
- where: packages/geom/src/outlineSegments.ts:59 (someSegment)
- scenario: Flatten a quadratic from (0,0) through (-2,2) to (10,0) with tolerance 4. Trim the stroke from t=0.1 to t=1. The exact start is (-0.26,0.36), which projects before the one retained chord and clamps to its start. The strict s0 < from comparison then keeps (0,0), so a hit at the exact trim start with threshold 0.1 misses.
- evidence: read
- severity: medium
- fix: packages/geom/src/outlineSegments.ts
- size: function
- cause: endpoint substitution requires an interior projection
- confidence: sure

## Region intersection can lose a quadratic bulge during fill resolution
- where: packages/geom/src/pathHitTest.ts:187 (fillMeets)
- scenario: Close a contour with a quadratic from (0,0) through (5,0.625) to (10,0), then lines down to (10,-5) and back through (0,-5). At the default tolerance of 0.5, the direct quadratic flattening retains its midpoint at y=0.3125. A rectangle spanning x=-1 to 11 and y=0.2 to 0.4 has no corner inside but crosses this bulge. The fallback converts the quadratic to a cubic with both controls at y≈0.417, flattens it to y=0, and returns false for that intersection.
- evidence: read
- severity: medium
- fix: packages/geom/src/pathSubpaths.ts, packages/geom/src/booleans/adapter.ts
- size: function
- cause: unresolved and resolved fill use different curve flattenings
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
