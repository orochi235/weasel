## The polygon adapter starts an implicit subpath at the wrong origin
- where: packages/geom/src/booleans/adapter.ts:75 (pathToMultiPolygonAbout)
- scenario: A polygon with origin (100, 100), local commands L(10,0) L(0,10) Z, and no initial M draws a small triangle starting at (100, 100). Direct conversion starts at (0, 0), creating a long triangle. In clipping, the same discrepancy occurs when the path's origin differs from the common clipping origin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pen initialized independently of coordinate frame
- confidence: sure

## MultiPolygon conversion fills holes whose rings have the same winding as the exterior
- where: packages/geom/src/booleans/adapter.ts:277 (multiPolygonToPathAbout)
- scenario: Pass the public converter a closed outer square and a smaller closed square in the same direction as its second ring. The MultiPolygon identifies the second ring as a hole by position, but the emitted nonzero path fills its center. The same issue affects round trips of evenodd compound paths whose nested rings have the same direction.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/ringsToPath.ts, packages/geom/src/booleans/trianglesToPath.ts
- size: design
- cause: positional hole semantics discarded when emitting winding-based fill
- confidence: sure

## A global side probe can drop an entire thin contour before splitting
- where: packages/geom/src/booleans/contours.ts:164 (orientBoundaries)
- scenario: Split a closed 1000 by 0.001 rectangle with a vertical segment through its middle. The one side test at the middle of a long edge offsets by slightly more than 0.001. Both probes are outside, so boundary recovery discards the rectangle instead of supplying its outline to the split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: side probe longer than local feature width
- confidence: sure

## Outline coverage can erase narrow rings offset along an unrelated axis
- where: packages/geom/src/booleans/coverageBoundary.ts:93 (boundaryOf)
- scenario: Pass ringsToPath a rectangle spanning x = 0 to 0.125 and y = 100000000 to 100000008. All vertices are exactly representable in float32. The near threshold is about 0.37 from y alone, so the two vertices at each end merge, the vertical pieces cancel, and coverage returns an empty successful result. Moving the rectangle back toward the origin restores the fill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: both axes merged at an absolute-coordinate scale taken from one axis
- confidence: sure

## A distant curved operand can make a small disjoint shape vanish from a union
- where: packages/geom/src/booleans/curveBoolean.ts:64 (cutContours)
- scenario: Union a half-unit square near (0, 0) with a radius-100 Bézier circle centered at (2000000, 0). The shared snap distance is about 2, so all four corners of the square become one vertex and all its straight edges disappear. The circle still classifies and closes, so the curve route succeeds and the union omits the square.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/curveEdges.ts
- size: design
- cause: whole-input extent controls local feature collapse without a fallback check
- confidence: sure

## Face arrangement filters out intact faces based on distance to other inputs
- where: packages/geom/src/booleans/curveFaces.ts:249 (contourFaces)
- scenario: Arrange a 1 by 1 rectangle at (0, 0) and a 100 by 100 rectangle at (2000000, 0). The line arrangement keeps the small rectangle's four sides and finds its covered unit-area cycle. The area cutoff is about 4 because it uses the entire extent, so the unit square and its exterior adjacency disappear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global sliver cutoff applied to independent intact components
- confidence: sure

## Files read

packages/geom/src/booleans/adapter.ts
packages/geom/src/booleans/arrangement.ts
packages/geom/src/booleans/clipper.ts
packages/geom/src/booleans/contourSegments.ts
packages/geom/src/booleans/contours.ts
packages/geom/src/booleans/coverageBoundary.ts
packages/geom/src/booleans/crossingPolish.ts
packages/geom/src/booleans/curveBoolean.ts
packages/geom/src/booleans/curveClassify.ts
packages/geom/src/booleans/curveEdges.ts
packages/geom/src/booleans/curveFaces.ts
packages/geom/src/booleans/curveOverlap.ts

<!-- done: 6 findings, files read: 12 -->
