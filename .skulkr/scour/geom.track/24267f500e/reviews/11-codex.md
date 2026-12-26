## Closed-track layout documents a different cutoff from the one it uses

- where: packages/geom/src/track/line.ts:51 (placeLineAlong)
- scenario: On a closed track of length 100, lay out items of lengths 90 and 30 with no gap. The second item starts 90 units after the first, so the documented start-based rule keeps it. Its center is 105 units after the first start, so `drawn[1]` is false and the item disappears. The existing closed-circle test also expects center-based clipping, so the public description and tested behavior disagree.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/line.ts
- size: line
- cause: item center compared to the first item's start
- confidence: sure

## Ellipse projection can choose the farther end of the minor axis

- where: packages/geom/src/track/ellipse.ts:127 (footBetween)
- scenario: Use radii 100 and 50, center (0, 0), start 0°, and end about 358.0006° as seen from the center, giving a parameter sweep of about 359°. For probe (0, 0.001), the true nearest point is the bottom (0, 50), at distance 49.999. The sample nearest the bottom is about half a parameter degree off and scores worse than the exact top sample. Only the top basin gets refined, and the result is the top at distance 50.001.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/ellipse.ts
- size: function
- cause: Newton refinement only runs in the best coarse sample's basin
- confidence: sure

## A nearly complete circle can disappear from its SVG representation

- where: packages/geom/src/track/pathData.ts:19 (arcsD)
- scenario: Draw fractions 0 through 0.9999999 of a clockwise radius-10 circle starting at 12 o'clock. The turn is below the two-arc cutoff, and four-decimal formatting makes both endpoints (0, -10). SVG omits the resulting coincident-endpoint arc, although the requested stretch is nearly a full circle.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/pathData.ts
- size: function
- cause: single-arc selection happens before coordinate quantization
- confidence: sure

## A reversed SVG stretch ending at a pen lift can draw across the lift

- where: packages/geom/src/track/pathData.ts:63 (polylineD)
- scenario: With path data `M0 0 H10 M100 0 H190`, the lift is at fraction 0.1. Draw from 0.8 down to 0.1. The computed final sample is 0.09999999999999998, so the loop first draws to (100, 0) at the lift and then appends a line to the earlier stroke near (10, 0). The requested stretch ends at (100, 0).
- evidence: read
- severity: medium
- fix: packages/geom/src/track/pathData.ts
- size: line
- cause: the last sample is recomputed instead of using the supplied endpoint
- confidence: sure

## A zero-width SVG stretch at a pen lift draws a bridge

- where: packages/geom/src/track/pathData.ts:59 (polylineD)
- scenario: For `M0 0 H10 M100 0 H110`, draw from 0.5 to 0.5. The initial move uses the landing point (100, 0), then the repeated samples use the default departure point (10, 0). A zero-width stretch draws a 90-unit stroke across empty space.
- evidence: read
- severity: low
- fix: packages/geom/src/track/pathData.ts
- size: line
- cause: start and sample use different lift sides on an empty interval
- confidence: sure

## Editing exposed arc metadata changes the SVG without changing the track

- where: packages/geom/src/track/arc.ts:61 (arcShape)
- scenario: Construct a clockwise quarter circle, then assign `shape.arc.direction = 'ccw'`. This typechecks because only the property holding the spec is readonly. The sampled stations still follow the captured clockwise sign, while trackShapeD reads the edited direction and draws a different arc between the same endpoints. The exposed ellipse spec permits the same edit.
- evidence: read
- severity: low
- fix: packages/geom/src/track/ellipse.ts, packages/geom/src/track/pathData.ts
- size: design
- cause: mutable exposed spec doubles as renderer metadata
- confidence: sure

## Bend classification counts the heading change across a pen lift

- where: packages/geom/src/track/shift.ts:17 (bendSide)
- scenario: Use `M0 0 H100 M200 0 V100`. Both strokes are straight, but the sample that crosses the lift compares an east tangent to a south tangent and adds -1 against the first stroke's normal. The result is -1 rather than 0 for two straight strokes.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.ts
- size: function
- cause: tangent differences are accumulated across disconnected subpaths
- confidence: sure

## Offset construction accepts an ellipse shifted exactly to a center of curvature

- where: packages/geom/src/track/shift.ts:44 (shiftTrack)
- scenario: Shift the upper half of an ellipse with radii 100 and 50 inward by 25. At either major-axis endpoint the curvature radius is 50²/100 = 25 and the offset has zero speed. Every finite sampled interval still advances on the offset, so the positive chord-dot-tangent test accepts it despite the documented null result at the curvature radius.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.ts
- size: design
- cause: finite chord tests detect reversal but miss a stationary point at the threshold
- confidence: sure

## Open projection of a shifted slice assumes its continuation is a straight ray

- where: packages/geom/src/track/shift.ts:107 (shiftTrack)
- scenario: Slice `M0 0 H100 M100 200 V300` from 0 to 0.25, then shift the slice by 5. The underlying path resumes vertically at x=105 after the lift, so the shifted slice's open station at f=3 is (105, 250). An open projection of that point instead uses the horizontal ray from the slice end through its open station at f=2 and returns about 2.1, which renders at (105, 205).
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.ts
- size: design
- cause: a path-kind wrapper can continue along underlying geometry beyond its own bounds
- confidence: sure

## Slicing an RTL line run switches the side of its normal

- where: packages/geom/src/track/slice.ts:21 (trackSlice)
- scenario: Make an RTL run over a horizontal line from (0, 0) to (100, 0), then slice its middle half. The run travels west and keeps its normal up. The slice recreates a westbound line with its normal down, so a positive normal shift moves the slice below the original run.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts
- size: line
- cause: line-kind optimization rebuilds the station frame from two points
- confidence: sure

## Open projection can select a pen-lift side that a run or slice cannot return

- where: packages/geom/src/track/run.ts:112 (trackRun)
- scenario: Over `M0 0 H10 M100 0 H110`, make a run from 0.5 to 1 with side 'path', or take the same slice. An open nearest query at (10, 0) returns f=0 and side 'before', with distance 90 to the bounded run. Passing that fraction and side with open enabled to at returns (100, 0). The endpoint override discards the side selected by the open projection.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts
- size: function
- cause: bounded endpoint side takes precedence even for explicitly open station reads
- confidence: sure

## Fitting sequences with negative gaps can report protruding items as unclipped

- where: packages/geom/src/track/place.ts:47 (runPlaces)
- scenario: Call `runPlaces([10, 90], -50, 50, 'start', 0)`. The total is 50, but the second item occupies -40 through 50 and is partly beyond the start. Both items report 'none' because the whole sequence fits by its total. The text-along-path fitting code computes this same gap for advances 10 and 90 in 50 units of room.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/place.ts
- size: line
- cause: total advance is treated as the occupied extent of every item
- confidence: sure

## A shifted closed polygon is marked closed while its endpoints are apart

- where: packages/geom/src/track/shift.ts:84 (shiftTrack)
- scenario: Shift the clockwise square `M0 0 H100 V100 H0 Z` outward by 5. The shifted start is (0, -5) and the shifted end is (-5, 0) because the two seam normals differ. The result still reports closed, so a wrapped item jumps across the seam. The sampler never accounts for the seam gap when computing the new length.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/shift.ts
- size: design
- cause: closed status is inherited before checking the offset seam
- confidence: sure

## A zero-radius arc projects to arbitrary fractions of a point track

- where: packages/geom/src/track/arc.ts:45 (arcShape.nearest)
- scenario: The UI's arcInBox returns a zero radius before layout or when the inset uses all the available radius. On a clockwise 0° to 90° track of that radius, nearest at a point due east of the center returns f=1, and due north returns f=0, although both refer to the same zero-length station. Line, path, and ellipse zero-length projection return f=0. A consumer using the projected fraction can jump between values as the probe moves around a stationary control.
- evidence: read
- severity: low
- fix: packages/geom/src/track/arc.ts
- size: line
- cause: angle projection runs for a collapsed track
- confidence: sure

## Restricted projection can miss a sharp corner on a continuous path

- where: packages/geom/src/track/slice.ts:96 (nearestContinuous)
- scenario: Use `M0 2 V1000 H1000 V0 H1 V1000 H-1000 V0 H0` and slice through length 5998 of its total 7998. For probe (0, 0), the full path's exact foot is outside the slice. Inside the slice the best foot is (1, 0), at length 3997 and distance 1. The 64-step grid misses that corner by over 30 units along the path, so the start at distance 2 wins the coarse pass. Refinement only searches next to the start and returns distance 2.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/run.ts
- size: design
- cause: a fixed grid across a continuous span omits authored corners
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

<!-- done: 15 findings, files read: 10 -->
