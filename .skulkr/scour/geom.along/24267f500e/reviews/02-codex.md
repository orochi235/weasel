## Rectangles with zero area can pass the interior overlap test
- where: packages/geom/src/box.ts:76 (rectsOverlap)
- scenario: A drag that stays at x=5 from y=2 to y=8 produces a zero-width rect via rectBetween. Against a rect spanning (0,0) to (10,10), all four overlap comparisons pass even though the drag rect has no interior.
- evidence: read
- severity: medium
- size: line
- cause: strict edge comparisons assume positive extents
- confidence: sure

## Positive angle wrapping discards already normalized small angles
- where: packages/geom/src/angle.ts:37 (wrapPositive)
- scenario: wrapPositive(1e-16) returns zero even though the positive input is already in range and should be returned intact. Adding a full turn rounds away the angle before the second remainder.
- evidence: read
- severity: low
- size: line
- cause: unconditional addition of the period
- confidence: sure

## A documented zero-distance ray hit can give a NaN point
- where: packages/geom/src/3d/ray3.ts:99 (pointOnRay)
- scenario: intersectRayAabb explicitly supports an infinite direction at t=0. A ray starting at (0,0,0) with direction (Infinity,0,0) inside [-1,1] on each axis returns t=0. Passing that hit to pointOnRay produces (NaN,0,0) instead of the origin.
- evidence: read
- severity: low
- size: line
- cause: zero parameter multiplied by an infinite direction
- confidence: sure

## Affine fitting substitutes a similarity for long, thin noncollinear geometry
- where: packages/geom/src/affineFit.ts:33 (fitAffine)
- scenario: Fit the four corners of a 2000 by 0.001 rectangle after scaling its height by 4, as with a nearly collapsed selection. The determinant is 4 and the cutoff is about 16. The function returns nearly uniform scale 1, even though a vertical scale of 4 fits the supplied points exactly.
- evidence: read
- severity: low
- size: function
- cause: rank threshold conflates thin geometry with collinearity
- confidence: sure

## The length table throws on a large single run of otherwise valid points
- where: packages/geom/src/along/lengthTable.ts:257 (anchorBreakpoints)
- scenario: Build a table from a single open polyline sampled at 200,000 points, with ordinary finite coordinates and no anchor metadata. expandedBreaks produces one breakpoint per point. Spreading those breakpoints into push exceeds the argument limit on common JS runtimes before the table can be returned.
- evidence: read
- severity: medium
- size: line
- cause: spreading an unbounded list into a function call
- confidence: sure

## A table reads changed curve controls against the original lengths
- where: packages/geom/src/along/lengthTable.ts:99 (segmentArc)
- scenario: An editor builds a table over a quadratic from (0,0) to (10,0) with control [5,0], then drags the control to [5,10] in the same array. The table still totals 10, but the first point query builds its lookup from the changed controls. Querying total can stop inside the new curve. If a point query happened before the edit, the cached lookup instead returns the old endpoint.
- evidence: read
- severity: medium
- size: design
- cause: eager lengths and lazy curve lookups share mutable caller data
- confidence: sure

## A structurally valid length table passes type checking and throws on query
- where: packages/geom/src/along/lengthTable.ts:112 (tableInternals)
- scenario: An adapter restores a LengthTable by copying dim, runs, total, runStart and segments from a stored table. Those fields constitute the declared interface and lengthAtSubpath can use them, but pointAtLength throws because the copy lacks the private symbol. The factory requirement can be expressed in the type.
- evidence: read
- severity: low
- size: design
- cause: public structural type omits required factory state
- confidence: sure

## BVH raycasts treat missing direction components as infinite
- where: packages/geom/src/bvh/bvhQuery.ts:160 (entry)
- scenario: A caller adapts a 2D ray to a 3D tree by lifting its origin to [0,0,0] and passing the original direction [1,0]. This typechecks. With a box spanning x=1..2 and y,z=-1..1, the missing z is treated as an infinite direction and clips far to 0, so the box silently disappears. With the origin inside a box the same incomplete ray can visit it at 0. Reject incomplete rays consistently or require a direction matching the tree dimension.
- evidence: read
- severity: low
- size: line
- cause: missing coordinates enter the infinity branch
- confidence: sure

## Rect mapping reports a transform when a collapsed source cannot cover the destination
- where: packages/geom/src/affine.ts:80 (rectToRect)
- scenario: Resize a zero-width rect at (0,0) with height 10 to a rect at (0,0) with width 5 and height 10. rectToRect uses an x scale of 1, so the mapped source still has width zero. pathMapFor returns this matrix as the map onto the destination because its rect branch delegates directly to rectToRect.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathMap.ts
- size: function
- cause: collapsed-axis fallback used for an impossible mapping
- confidence: sure

## A closed run with an explicit returning anchor counts the closing edge twice in segment fractions
- where: packages/geom/src/along/lengthTable.ts:248 (anchorBreakpoints)
- scenario: Build a path M(0,0) L(10,0) L(0,0) Z and query its table at segment fraction 1/2. extractPolylines drops the duplicate point and preserves its anchor, and expandedBreaks puts that anchor at the closing edge's end. anchorBreakpoints then appends a synthetic end anchor at the same length. The table counts three segments and returns length 15 at fraction 1/2 even though the two retained segments have their join at length 10.
- evidence: read
- severity: medium
- size: function
- cause: synthetic close breakpoint added after the closing edge already has an end anchor
- confidence: sure

## Files read

packages/geom/src/3d/along3.ts
packages/geom/src/3d/index.ts
packages/geom/src/3d/mat4.ts
packages/geom/src/3d/portCurve3.ts
packages/geom/src/3d/ray3.ts
packages/geom/src/3d/vec3.ts
packages/geom/src/affine.ts
packages/geom/src/affineFit.ts
packages/geom/src/along/along.bench.ts
packages/geom/src/along/arcLookup.ts
packages/geom/src/along/bezier.ts
packages/geom/src/along/curvePosition.ts
packages/geom/src/along/lengthTable.ts
packages/geom/src/along/pathTable.ts
packages/geom/src/along/positions.ts
packages/geom/src/angle.ts
packages/geom/src/box.ts
packages/geom/src/bvh/bvh.ts
packages/geom/src/bvh/bvhQuery.ts

<!-- done: 10 findings, files read: 19 -->
