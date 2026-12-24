## Editing the closing-line alias can silently leave the visible corner unchanged
- where: packages/geom/src/paths/cornerSpec.ts:76 (withCorners)
- scenario: On `M0 0 L100 0 L100 100 L0 100 L0 0 Z`, set anchor 0 to round with setback 10, then set anchor 4 to bevel with setback 20. Both indices identify the same corner in cornerFrameAt, but expansion still draws the old round corner because only writes to index 0 clear their twin. Writing through either index should update the shared corner.
- evidence: read
- severity: medium
- size: function
- cause: one-way alias invalidation
- confidence: sure

## A zero-radius shape choice is lost at an interpolation endpoint
- where: packages/geom/src/paths/cornerSpec.ts:122 (lerpCorners)
- scenario: Interpolate an anchor from a stored bevel with radius 0 to a round with radius 20. At t=0 the result has a stored round with radius 0, so dragging the radius out of the sampled starting path draws a round instead of the bevel selected in the source. The endpoint should preserve its stored shape.
- evidence: read
- severity: low
- size: line
- cause: interpolation uses the positive-radius endpoint's shape even at the sharp endpoint
- confidence: sure

## Resolving corners can drop a field the return type promises is present
- where: packages/geom/src/paths/corners.ts:171 (resolveCorners)
- scenario: Pass a PolygonPath refined to have a required corners array, such as an inferred object literal with a round spec. The generic overload returns the same refined type and accepts a subsequent read of result.corners.length, but expansion removes corners and the read throws.
- evidence: read
- severity: medium
- size: design
- cause: generic return promises preservation of overwritten fields
- confidence: sure

## Cubic-versus-cubic crossing detection can discard two real intersections as flat
- where: packages/geom/src/paths/crossingsAmong.ts:163 (split)
- scenario: Compare `M0 0 C300 0 700 0 1000 0` with `M499 0.0002 C499.5 -0.0006 500.5 -0.0006 501 0.0002`. The second segment crosses y=0 twice, but both pieces qualify as flat under the long segment's 0.001 tolerance and their horizontal chords never intersect. Encoding the first segment as L instead finds both roots. Imported paths can encode straight runs as cubic commands.
- evidence: read
- severity: medium
- size: design
- cause: flat chord rejection loses shallow excursions
- confidence: sure

## Line–cubic crossing detection reports tangential touches as crossings
- where: packages/geom/src/paths/crossingsAmong.ts:123 (lineCurveCrossings)
- scenario: Compare a line from (0,0) to (12,0) with `M0 3 C4 -1 8 -1 12 3`. The cubic's signed distance is `3(1-2t)^2`, so it touches the line at t=0.5 and stays on the same side. The extrema interval endpoint is collected as a transverse root, so callers such as growRegion's self-crossing check classify a touch as a crossing.
- evidence: read
- severity: medium
- size: function
- cause: extrema roots are accepted without testing whether distance changes sign
- confidence: sure

## Keeping empty segments drops zero-length rectangle sides
- where: packages/geom/src/paths/cubicContours.ts:137 (rectContours)
- scenario: Read a width-0, height-20 rectangle with keepEmpty enabled. Only its two vertical runs survive, although the equivalent four-anchor polygon preserves its zero-length explicit side. A reader retaining anchor correspondence loses positions on the rect branch.
- evidence: read
- severity: low
- size: function
- cause: rect dispatch ignores keepEmpty
- confidence: sure

## Closed-path drape measures and draws across clipped-off corners
- where: packages/geom/src/paths/drape.ts:90 (measureAnchorPath), packages/geom/src/paths/drape.ts:180 (drapeBand)
- scenario: Use the drape tool on a rectangular polygon with a 20-unit bevel on a corner next to the dragged anchor. Anchor enumeration carries the bevel spec, but segmentControls follows the original edges all the way through the removed vertex. The band draws across the clipped-off part and the falloff is calculated along uncut edges, contrary to the drawn-curve distance contract.
- evidence: read
- severity: medium
- size: design
- cause: the measurement and overlay both read the sharp editing geometry
- confidence: sure

## Corner interpolation treats two names for one closing corner as separate corners
- where: packages/geom/src/paths/cornerSpec.ts:122 (lerpCorners)
- scenario: On two copies of the same explicitly closed square, store a round setback of 20 on anchor 0 in the first and on its closing-line alias in the second. Both endpoint outlines match, but interpolating halfway stores setback 10 in both slots and expansion chooses the first slot, visibly shrinking the corner halfway through the transition.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/pathPoseDescriptor.ts
- size: design
- cause: slotwise interpolation lacks contour alias information
- confidence: sure

## Files read

packages/geom/src/paths/cornerShape.ts
packages/geom/src/paths/cornerSpec.ts
packages/geom/src/paths/corners.ts
packages/geom/src/paths/crossingsAmong.ts
packages/geom/src/paths/cubicContours.ts
packages/geom/src/paths/cubicMath.ts
packages/geom/src/paths/curvature.ts
packages/geom/src/paths/drape.ts

<!-- done: 8 findings, files read: 8 -->
