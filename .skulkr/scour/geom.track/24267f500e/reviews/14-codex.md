## Ellipse projection can return the seam instead of the point being projected
- where: packages/geom/src/track/ellipse.ts:127 (footBetween)
- scenario: Make a full ellipse with both radii 100 and start 0. Project its point at 359.9° with open enabled and about 0.5. Both ends of the search interval [0°, 360°] beat the interior samples. The early tie rule selects 0°, and Newton's update toward −0.1° clamps there. The result should be near 359.9°, inside the chosen turn. Bounded projection has the mirror failure for a point at 0.1° because it favors 360°.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/ellipse.test.ts
- size: function
- cause: only one side of the periodic search boundary is refined
- confidence: sure

## A reverse SVG stretch can draw across its final pen lift
- where: packages/geom/src/track/pathData.ts:63 (polylineD)
- scenario: Use a two-stroke path with lengths 20 and 80 and a wide gap. Export the stretch from 0.8 to 0.2. The last sample falls just below 0.2. The lift emits a line to the second stroke's start and suppresses the move because the lift is the requested end. The extra sample then emits a line across the gap to the first stroke. The output should stop at the second stroke's start.
- evidence: read
- severity: low
- fix: packages/geom/src/track/pathData.test.ts
- size: line
- cause: final sample is recomputed instead of using the exact endpoint
- confidence: sure

## Open run projection can select a pen-lift side that the run cannot read
- where: packages/geom/src/track/run.ts:118 (trackRun.nearest)
- scenario: Build a run over fractions 0.5 to 1 of `M0 0 H10 M100 0 H110` in LTR reading order. Open nearest to (10, 0) returns f = 0 with side 'before', selecting the first stroke's end. Even with that side and open enabled, run.at returns (100, 0), because the run forces the landing side at its start. A slice over the same fractions makes the same contradictory projection.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts, packages/geom/src/track/run.test.ts, packages/geom/src/track/slice.test.ts
- size: function
- cause: open projection bypasses the boundary-side rule used by station lookup
- confidence: sure

## A pen lift between straight strokes is counted as a bend
- where: packages/geom/src/track/shift.ts:13 (bendSide)
- scenario: Measure `M0 0 H100 M200 0 V100`. Each drawable stroke is straight, but the sampled tangent changes from right to down across the gap and contributes −1. bendSide should return 0. SwatchGrid uses the nonzero answer to choose the side for successive rings.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.test.ts
- size: function
- cause: tangents are differenced across pen lifts
- confidence: sure

## Offsetting a sharp path corner adds length across a gap in the offset
- where: packages/geom/src/track/shift.ts:45 (shiftTrack)
- scenario: Shift `M0 0 H100 V100` by +10. The incoming offset tends to (100, −10) and the outgoing offset starts at (110, 0). The sampled table charges roughly 14 px of extra length across that jump while at still jumps directly with the underlying normal. An offset needs either a join that can be traversed or an explicit lift with zero length across the gap.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/shift.test.ts
- size: design
- cause: the offset table treats a discontinuous corner normal as a continuous span
- confidence: sure

## Shifted path slices project onto straight rays even when their continuation follows more strokes
- where: packages/geom/src/track/shift.ts:101 (shiftTrack.nearest)
- scenario: Slice `M0 0 H100 M200 0 H300` to fractions 0 through 0.25 and shift it by +10. The open shifted track passes through (220, −10) at about f = 2.4. Open nearest projects along the straight line from (50, −10) through (100, −10) and returns about 4.4. Reading that fraction gives about (320, −10).
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.test.ts
- size: design
- cause: path kind is taken as proof that both open continuations are rays
- confidence: sure

## An offset elliptical arc advances at the wrong speed beyond its ends
- where: packages/geom/src/track/shift.ts:53 (toBaseOpen)
- scenario: Offset a partial ellipse with radii 100 and 50 by +10. Advance past one of its ends by equal distances. The offset curve should advance by equal arc lengths, but the mapping continues at the single end-sample scale. The ratio of offset length to base length changes as the extension moves from a high-curvature tip to a flatter side.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.test.ts
- size: function
- cause: linear distance extrapolation on a variable-curvature continuation
- confidence: sure

## Exporting a zero-width stretch at a pen lift draws the gap
- where: packages/geom/src/track/pathData.ts:60 (polylineD)
- scenario: Export `trackShapeD(shape, 0.5, 0.5)` for `M0 0 H10 M100 0 H110`. The initial move is to (100, 0), then every sample uses the default before-side station at (10, 0). This draws a 90 px segment although the requested stretch has zero length.
- evidence: read
- severity: low
- fix: packages/geom/src/track/pathData.test.ts
- size: line
- cause: start and sample lookups choose opposite lift sides for a stationary stretch
- confidence: sure

## Bounded projection can skip the closest turn in a single continuous stroke
- where: packages/geom/src/track/slice.ts:96 (nearestContinuous)
- scenario: Use `M2 0 H0 H1007.5 H1 H33 M0 -1 H-10` and take the first 2048 of its 2058 px. Query (0, −1). The full-path foot is on the excluded stroke. In the retained stroke the correct foot is (0, 0), 2 px from its start. The 32 px sample grid favors (1, 0) at distance 2016 along the stroke and refines only that neighborhood. It returns a distance of about √2 where the true distance is 1.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/slice.test.ts
- size: design
- cause: one coarse sample winner stands in for all local minima of a subpath
- confidence: sure

## Changing exposed arc metadata makes SVG output disagree with the track
- where: packages/geom/src/track/arc.ts:17 (ArcTrackShape)
- scenario: Construct a clockwise quarter circle and assign 'ccw' to its exposed arc.direction. The assignment typechecks and trackShapeD now emits the opposite SVG sweep between the original endpoints, while at and nearest still run clockwise. EllipseTrackShape exposes the same writable nested field and has the same split.
- evidence: read
- severity: low
- fix: packages/geom/src/track/ellipse.ts, packages/geom/src/track/pathData.test.ts
- size: design
- cause: writable construction metadata is reused by export after sampling has captured its own values
- confidence: sure

## Editing a returned pen-lift station can move the track
- where: packages/geom/src/track/path.ts:34 (pathShape.at)
- scenario: Read a station at the lift of `M0 0 H10 M100 0 H110`, then add 5 to its point.y to position an annotation. Reading that side again yields y = 5 even though nearest still projects onto the original measure. The same edit at an ordinary station leaves the track alone. Runs, slices and shifted tracks also return cached lift stations or their nested points.
- evidence: read
- severity: low
- fix: packages/geom/src/track/shape.ts, packages/geom/src/track/run.ts, packages/geom/src/track/slice.ts, packages/geom/src/track/shift.ts
- size: design
- cause: mutable station data exposes cached lift geometry
- confidence: sure

## Following a zero-width run extends it in a straight line
- where: packages/geom/src/track/place.ts:64 (runPlaceAt)
- scenario: Make a run with from and to both 0.25 on a circle. Call runPlaceAt with distance 20 and past 'follow'. The result moves 20 px along the station tangent even though this run's open at always returns the same circle station. The follow placement should stay at that station, with any requested normal shift applied.
- evidence: read
- severity: low
- fix: packages/geom/src/track/place.test.ts
- size: line
- cause: zero length falls through from follow to tangent extension
- confidence: sure

## Roundoff can activate the overflow offset for a sequence that fits exactly
- where: packages/geom/src/track/place.ts:39 (runPlaces)
- scenario: Place widths 0.1 and 0.2 in room 0.3 with a nonzero scroll offset, zero gap and no explicit anchor. The sum is 0.30000000000000004, so an exactly filled run takes the overflow branch and shifts by the whole scroll offset. The clipping code already treats differences this small as endpoint roundoff.
- evidence: read
- severity: low
- fix: packages/geom/src/track/place.test.ts
- size: line
- cause: fit and clipping use different endpoint tolerances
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

<!-- done: 13 findings, files read: 10 -->
