## Corner interpolation loses the active cut when a closing-line alias changes between keyframes
- where: packages/geom/src/paths/cornerSpec.ts:135 (lerpCorners)
- scenario: Interpolate two closed polygons with the same command and anchor counts. In A the final L ends on the first anchor and carries a round setback of 20. In B the corresponding endpoint has moved away from the first and both anchors are sharp. Once the endpoint moves off the seam the final anchor has a separate corner, and the first anchor immediately loses its cut. The intended interpolation from the cut on A's first corner to B's sharp first corner should taper the cut there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint alias lookup requires identical aliases in both keyframes
- confidence: likely

## A closed one-cubic loop cannot round its sharp seam
- where: packages/geom/src/paths/corners.ts:59 (contourCuts)
- scenario: Apply a round setback of 10 at anchor 0 of `M0 0 C100 0 0 100 0 0 Z`. The incoming tangent points down and the outgoing tangent points right, so there is a 90-degree corner. The frame lookup returns null and expansion leaves the seam sharp because the incoming and outgoing ends belong to the same segment. Both setbacks should be taken from that segment, sharing its length.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment identity substitutes for comparing the two endpoint tangents
- confidence: sure

## A straight cubic with a stationary handle configuration can miss a transverse intersection
- where: packages/geom/src/paths/crossingsAmong.ts:205 (split)
- scenario: Cross the horizontal cubic with controls (0,0), (100,0), (0,0), (100,0) with the bent cubic (50.001,-50), (60.001,-25), (40.001,25), (50.001,50). The latter crosses y=0 at t=0.5, x=50.001. The horizontal cubic stays unsplit because its controls lie within its chord, but its parameter at that x is about 0.514, far from the chord guess of 0.50001 relative to the stationary point. Newton first clamps the horizontal parameter to 1, then runs out of steps while its remaining x error still exceeds the acceptance tolerance. The intersection is omitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flat chord fraction used as the parameter of a nonlinear straight cubic
- confidence: sure

## A drape band can draw across a new round corner as a straight shortcut
- where: packages/geom/src/paths/drape.ts:219 (drapeBand)
- scenario: Measure the open anchor chain (0,0), (100,0), (100,100) with no corner specs. Draw a band from that measure on the same chain with a round setback of 20 on the middle anchor, selecting it with a radius of 50. This is the documented separate measured and drawn geometry case. The overlay reaches (80,0) and then connects straight to a sample on the outgoing vertical edge. It skips the round arc because both drawn segments sample only their trimmed runs, and the existing polyline never adds the new segment's start. The band should pass through the drawn arc.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measured segments without cut parts suppress current corner halves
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
packages/geom/src/paths/drapeGeometry.ts

<!-- done: 4 findings, files read: 9 -->
