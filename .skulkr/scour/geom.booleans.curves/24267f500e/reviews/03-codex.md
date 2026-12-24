## Polygon conversion starts commands without a move at the wrong origin
- where: packages/geom/src/booleans/adapter.ts:75 (pathToMultiPolygonAbout)
- scenario: A closed path with origin (100, 100) and local commands L(10, 0) L(0, 10) Z should fill the triangle with its implicit start at (100, 100). The adapter inserts (0, 0) as the first vertex even though it converts the remaining points to world coordinates. With an explicit measurement origin, it likewise fails to express the implicit start relative to that origin.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/adapter.ts
- size: line
- cause: initial pen and close destination hard-coded to zero
- confidence: sure

## MultiPolygon conversion fills same-winding holes
- where: packages/geom/src/booleans/adapter.ts:295 (multiPolygonToPathAbout)
- scenario: Convert a polygon with an outer square from (0, 0) to (10, 10) and a hole square from (2, 2) to (4, 4), both rings traversed in the same direction. MultiPolygon assigns the second ring the role of a hole by position. The converter writes both directions unchanged into a nonzero path, which covers (3, 3).
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/adapter.ts
- size: function
- cause: ring role discarded when converting to nonzero winding
- confidence: sure

## Knife drops a long narrow filled contour before checking the cut
- where: packages/geom/src/booleans/contours.ts:164 (orientBoundaries)
- scenario: Split a rectangle from (0, 0) to (1000000, 1) with the segment from (500000, -1) to (500000, 2). The longest edge is horizontal and the probe distance is approximately 1, greater than the rectangle's thickness. Both probe points lie outside, so the rectangle is discarded and splitPathBySegment returns null instead of two pieces.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/contours.ts
- size: function
- cause: side probe crosses the opposite boundary
- confidence: sure

## A translated stroke outline loses thin geometry along its other axis
- where: packages/geom/src/booleans/coverageBoundary.ts:91 (boundaryOf)
- scenario: Pass ringsToPath a rectangular outline with x coordinates 268435456 and 268435488 and y coordinates 0 and 0.5. All coordinates are exactly representable as float32. The merge radius exceeds 1 due to the x offset, so the two y coordinates merge at each end. Opposite boundary edges cancel and the function returns an empty path where it should preserve the rectangle.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/coverageBoundary.ts
- size: function
- cause: one absolute coordinate scale drives snapping on both axes
- confidence: sure

## Opposite traversals of a closed cubic are counted in the same direction
- where: packages/geom/src/booleans/curveOverlap.ts:68 (mergeCoincident)
- scenario: Intersect M0 0 C10 20 -10 20 0 0 Z with the same loop traversed as M0 0 C-10 20 10 20 0 0 Z. The coincident loop edges both start and end at the one shared vertex. Their matching start IDs cause mergeCoincident to record a positive run for both, even though the second crosses from fill to exterior in the opposite direction. With one run per operand the absolute winding check hides the bad sign. The wrong sign is observable when the first operand contains both traversals of the loop under nonzero and the second contains one: the first operand's actual winding difference is zero but the merged edge reports two, forcing polygon fallback instead of preserving the second operand's cubic in a union.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/curveOverlap.ts
- size: function
- cause: shared vertex IDs cannot distinguish self-loop directions
- confidence: sure

## A distant operand can erase a closed cubic from the default face arrangement
- where: packages/geom/src/booleans/curveFaces.ts:58 (chords)
- scenario: Call pathDividePieces with M0 0 C4 4 -4 4 0 0 Z and a disjoint rectangle near x=2000000. The default tolerance is about 20. The closed cubic gets one chord, whose ends coincide, and arrangeLines ignores it. The result omits the cubic's entire covered region even though there is no interaction with the other operand.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/curveFaces.ts
- size: function
- cause: global flattening tolerance permits a closed curve to become a zero-length chord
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
