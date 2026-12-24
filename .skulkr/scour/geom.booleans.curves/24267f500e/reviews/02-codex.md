## MultiPolygon holes disappear when their rings have the same winding as the shell
- where: packages/geom/src/booleans/adapter.ts:277 (multiPolygonToPathAbout)
- scenario: Convert one polygon with a closed 100×100 square shell and a closed 40×40 square hole, supplying both rings counterclockwise. The hole is declared by its position in the polygon, but the emitted nonzero path has winding two inside it and fills it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: ring order encodes holes on input but emission copies ring direction into nonzero fill
- confidence: sure

## A cut can erase thin regions of a compound path
- where: packages/geom/src/booleans/contours.ts:164 (orientBoundaries)
- scenario: Cut a compound path containing a 1000×1000 rectangle and a separate 100×0.001 rectangle. Even when the cut only crosses the large component, the side probes on the small rectangle's longest edge both land outside it, so the small rectangle is dropped from the boundaries used by splitBySegment.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: global probe distance exceeds local feature thickness
- confidence: sure

## Flattened booleans start an implicit subpath at the wrong point
- where: packages/geom/src/booleans/adapter.ts:75 (pathToMultiPolygonAbout)
- scenario: Extend the origin-bearing implicit-start fixture in packages/geom/src/paths/implicitStart.test.ts to a closed triangle with origin (5,7) and local line endpoints (10,0) and (10,10). Union a disjoint polygon first with origin (100,100), so the clipper uses that frame. The triangle's first vertex becomes world (100,100) instead of (5,7), stretching the triangle and potentially joining the disjoint operands. Direct pathToMultiPolygon also gets it wrong, starting at world (0,0).
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the initial pen and close target ignore the source origin and clipping frame
- confidence: sure

## Curve-preserving union can silently drop a small closed component
- where: packages/geom/src/booleans/curveEdges.ts:196 (cutEdges)
- scenario: Union a rounded box approximately 1000 units wide with a separate single-cubic loop starting and ending at (1200,0), with controls (1200.02,0) and (1200,0.02). The loop's control box is smaller than 100 times the vertex snap distance, so its sole edge is discarded. Classification checks only the remaining edges and the successful curve result omits the loop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closed curves are discarded by a global size threshold with no fallback signal
- confidence: sure

## Default face flattening can erase a closed cubic before tracing
- where: packages/geom/src/booleans/curveFaces.ts:74 (flatten)
- scenario: Divide a 10000×10000 rectangle together with a separate cubic loop starting and ending at (11000,0), with controls (11000.05,0) and (11000,0.05). The default tolerance gives the loop one chord, whose endpoints coincide. arrangeLines drops it as zero-length and the divide output omits a covered component.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the chord error bound imposes no topology minimum for closed curves
- confidence: sure

## Translating a ring can make coverage collapse its width
- where: packages/geom/src/booleans/coverageBoundary.ts:93 (boundaryOf)
- scenario: Pass ringsToPath a 1×64 rectangle with x from 0 to 1 and y from 1000000000 to 1000000064. All coordinates are exactly representable in float32, so the merge distance is about 3.73. It merges the two distinct corners at each height, erasing the rectangle and returning an empty loop list. The same rectangle at y=0 survives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: point welding scales both axes by the largest absolute coordinate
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
