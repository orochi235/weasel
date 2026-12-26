## SVG output cuts across sharp corners in a path stretch
- where: packages/geom/src/track/pathData.ts:49 (polylineD)
- scenario: Draw the reverse of the two-segment path M 0 0 L 30 0 L 30 70 with trackShapeD(shape, 1, 0). No sample lands at the corner fraction 0.3, so the output connects one point on the vertical segment directly to a point on the horizontal segment. The outline should pass through (30, 0).
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/shape.ts
- size: design
- cause: uniform sampling preserves pen lifts but omits corner stations
- confidence: sure

## Editing public arc or ellipse metadata leaves readers describing different curves
- where: packages/geom/src/track/arc.ts:61 (arcShape), packages/geom/src/track/ellipse.ts:196 (ellipseShape)
- scenario: Construct a 100 px clockwise quarter-circle, then set shape.arc.direction = 'ccw' through the exported mutable ArcTrackSpec. The stations still follow the original clockwise curve, but trackShapeD now draws a counterclockwise arc between those stations. Ellipses expose the same mutable direction. The exposed spec should stay consistent with the constructed shape.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/pathData.ts, packages/geom/src/track/slice.ts
- size: design
- cause: mutable construction metadata is shared with drawing while station math captures its fields
- confidence: sure

## Ellipse projection can select the wrong side of the ellipse
- where: packages/geom/src/track/ellipse.ts:127 (footBetween)
- scenario: On an ellipse centered at (0, 0) with radii 100 and 10 and angles 0 to 340, query (0, 0.02). The closest point is (0, 10). The sampled point at the top beats both samples bracketing the bottom because those samples miss the axis by roughly 1 degree or more. Newton then refines only the top and returns (0, -10).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selecting a single basin before refinement
- confidence: sure

## A reverse SVG stretch that ends at a pen lift can draw across the gap
- where: packages/geom/src/track/pathData.ts:63 (polylineD)
- scenario: Use M 0 0 H 20 M 100 0 H 180 and draw from 0.8 to 0.2. The last sample evaluates to 0.19999999999999996. The lift handler draws to (100, 0) and correctly suppresses the move at the requested endpoint, but the sample then draws a line to near (20, 0). The stretch should stop at (100, 0).
- evidence: read
- severity: medium
- fix:
- size: line
- cause: final sample is recomputed instead of taking the exact endpoint
- confidence: sure

## A placement offset is silently ignored when the items fit
- where: packages/geom/src/track/place.ts:41 (runPlaces)
- scenario: Call placeAlongRun on a 100 px horizontal line with lengths [20], align 'center' and offset 10. The documented lay-back option should move the center from 50 to 40, but the fitting branch keeps it at 50. The same offset works when an anchor is supplied or the items overflow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit alignment discards offset and bypasses clipping
- confidence: sure

## Slicing a straight reading run changes the side items stand on
- where: packages/geom/src/track/slice.ts:18 (trackSlice)
- scenario: Make an RTL run over a horizontal line from left to right, then slice the middle half. The run reads leftward with an upward normal. The slice rebuilds its line right-to-left and assigns the leftward line's downward normal. A positive stand-off lands below the sliced run and above the original.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebuilding from endpoints loses the source normal
- confidence: sure

## Open projection can pick a pen-lift station that the run or slice cannot read back
- where: packages/geom/src/track/run.ts:112 (trackRun), packages/geom/src/track/slice.ts:36 (trackSlice)
- scenario: On M 0 0 H 20 M 100 0 H 120, take the second half as a path-side run or slice. Open nearest to (20, 0) returns f = 0 and side 'before' from the underlying track. Reading that answer back with open and side 'before' gives (100, 0) because the stretch forces 'after'. The open projection and open station lookup should agree about the selected station.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open projection sees both sides while endpoint lookup forces the interior side
- confidence: sure

## Disconnected straight strokes are reported as bending
- where: packages/geom/src/track/shift.ts:13 (bendSide)
- scenario: Ask for the bend of M 0 0 H 50 M 100 100 V 150. Both strokes are straight, but the sample loop counts the change of heading across the pen lift as a right turn. SwatchGrid uses that result to choose a side for its rings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tangent differences are accumulated across pen lifts
- confidence: sure

## An outward shift counts a corner gap as length without providing any stations along it
- where: packages/geom/src/track/shift.ts:45 (shiftTrack)
- scenario: Shift M 0 0 H 50 V 50 outward by 10. The first shifted leg ends at (50, -10) and the second starts at (60, 0). The table charges for crossing the gap as part of the shifted length, but at samples the original legs and jumps between those two points. Spacing along the result cannot follow the length it reports.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/shape.ts
- size: design
- cause: offset discontinuities at kept corners are treated as continuous chords
- confidence: sure

## Mutating a returned pen-lift point changes later station lookups
- where: packages/geom/src/track/path.ts:23 (pathShape)
- scenario: On M 0 0 H 20 M 100 0 H 120, call at(0.5), then adjust the returned point's x before using it as a label position. The mutable point is the one stored in the lift. Subsequent calls return the adjusted position while nearest still projects to the original stroke.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/run.ts, packages/geom/src/track/slice.ts, packages/geom/src/track/shift.ts
- size: design
- cause: station lookup exposes cached mutable pen-lift vectors
- confidence: sure

## A shifted path slice projects onto a straight ray even when its continuation turns
- where: packages/geom/src/track/shift.ts:103 (shiftTrack)
- scenario: Take the first quarter of M 0 0 H 50 V 50 and shift it by 5. Its open lookup continues along the underlying path and goes through (55, 40) on the shifted vertical leg. Open nearest to (55, 40) instead projects onto the ray from (25, -5) through its open station at f = 2, returning a fraction near 2.22 that reads back near (55, 5). The projection should select the fraction on the vertical leg.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts, packages/geom/src/track/run.ts
- size: design
- cause: path kind is used as a guarantee that the continuation is straight
- confidence: sure

## A restricted path search can miss the closer of two passes
- where: packages/geom/src/track/slice.ts:96 (nearestContinuous)
- scenario: Use M -32 1 H 28.5 V -0.9 H -37.6 V 0 H 0, retain the first 128 px, and ask for the nearest station to (0, 0). The full path's zero-distance foot lies outside the retained stretch. The bounded fallback samples every 2 px and hits (0, 1) exactly at distance 32 along the stretch. The closer pass (0, -0.9) lies at distance 90.9 along the stretch, so both bracketing samples have probe distance greater than 1. The fallback refines only the farther pass.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts
- size: design
- cause: a uniform grid chooses one refinement interval before comparing local minima
- confidence: sure

## Files read

packages/geom/src/track/arc.ts
packages/geom/src/track/ellipse.ts
packages/geom/src/track/line.ts
packages/geom/src/track/path.ts
packages/geom/src/track/pathData.ts
packages/geom/src/track/place.ts
packages/geom/src/track/run.ts
packages/geom/src/track/shape.ts
packages/geom/src/track/shift.ts
packages/geom/src/track/slice.ts

<!-- done: 12 findings, files read: 10 -->
