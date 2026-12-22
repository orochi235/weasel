## Saturated closing-line cuts erase the source for its explicit endpoint
- where: packages/geom/src/paths/corners.ts:284 (emitContour)
- scenario: Close a 100-unit square with an explicit line back to its first point and give both ends of that line a setback of 50. The line's span collapses to its midpoint and the emitter skips it, so the explicit endpoint's source never appears in the remap. With distinct vertex colors on the first and closing anchors, the closing color disappears even though the emitter explicitly preserves that source when the line has any remaining length.
- evidence: read
- severity: medium
- size: function
- cause: empty-span culling overrides explicit-close source preservation
- confidence: sure

## A shallow cubic can cross a straight-looking cubic twice without detection
- where: packages/geom/src/paths/crossingsAmong.ts:166 (split)
- scenario: Import an SVG with a horizontal C from (0,0) to (3000,0) with controls at its thirds, and another C from (100,.002) to (200,.002) with controls at x = 130 and 170 and y = -.003. The second cubic dips below zero in the middle. Both are marked as cubics, and both pass the .003 flatness threshold. Their chords are parallel, so no crossings are returned. Writing the same long edge as L finds both crossings through the line–curve solver.
- evidence: read
- severity: medium
- size: function
- cause: pair-wide flatness threshold discards crossings when chords miss
- confidence: sure

## The line–curve solver treats a tangent touch as a crossing
- where: packages/geom/src/paths/crossingsAmong.ts:137 (lineCurveCrossings)
- scenario: Use a horizontal line from (0,0) to (120,0) and a cubic with points (0,3), (40,-1), (80,-1), (120,3). The cubic touches y = 0 at its interior minimum and stays on the same side. Both monotone intervals contribute that minimum as a root, and keep emits it once as a crossing. growRegion then classifies the touch as a crossing.
- evidence: read
- severity: medium
- size: function
- cause: extrema accepted without checking for a sign change across the root
- confidence: sure

## Animating between equivalent closing-corner specs changes the radius
- where: packages/geom/src/paths/cornerSpec.ts:130 (lerpCorners)
- scenario: Interpolate two copies of a square that closes with an explicit line and Z. Store a round radius of 20 at the first anchor in one copy and at the explicit closing endpoint in the other. Both copies draw the same corner. At the midpoint, the path pose interpolator assigns 10 to each slot, and expansion draws just the first slot's 10. The corner shrinks during a transition between identical outlines.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/pathPoseDescriptor.ts, packages/geom/src/paths/cornerSpec.ts
- size: design
- cause: raw corner slots interpolated without resolving closing-line aliases
- confidence: sure

## Interpolating to a zero-radius corner loses its stored shape
- where: packages/geom/src/paths/cornerSpec.ts:136 (lerpCorners)
- scenario: In pathPoseDescriptor.lerp, interpolate from a bevel with radius 20 to a round corner with radius 0. At t = 1 the position and radius match the destination, but cornerSpecAt reports bevel. A subsequent radius edit therefore reveals a bevel instead of the round shape already picked at the destination.
- evidence: read
- severity: medium
- size: function
- cause: active endpoint's shape used even at the sharp endpoint
- confidence: sure

## Rect contour conversion drops zero-length sides even when requested to keep them
- where: packages/geom/src/paths/cubicContours.ts:142 (rectContours)
- scenario: Read a rect of width 0 and height 100 with keepEmpty enabled. The contour contains only the two vertical segments. The equivalent polygon with all four sides explicitly written retains all four, as required by a caller counting a slot per side.
- evidence: read
- severity: low
- size: function
- cause: rect fast path ignores keepEmpty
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

<!-- done: 6 findings, files read: 8 -->
