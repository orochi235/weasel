## A displayed line draws an item whose center has already passed its first lap
- where: packages/geom/src/track/line.ts:51 (placeLineAlong)
- scenario: On a 100 px circle, lay out items of widths 80 and 30 with a 10 px gap. The second starts 90 px from the first start and its center lands at 105 px. The documented start-based rule would draw it, but the center-based test hides it.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: center used as item start
- confidence: sure

## A partial path drawing cuts across sharp corners
- where: packages/geom/src/track/pathData.ts:70 (polylineD)
- scenario: Draw the 0..0.8 stretch of a path that goes 30 px right and 70 px down. The corner at fraction 0.3 happens to land on a sample with those values, but changing the first leg to 31 px and the second to 69 px puts the corner between samples. The SVG connects those samples diagonally and omits the vertex while the measured track follows both straight legs.
- evidence: read
- severity: low
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/shape.ts
- size: design
- cause: sampling grid has no mandatory corner stations
- confidence: sure

## A reverse SVG stretch can select both sides of its final pen lift
- where: packages/geom/src/track/pathData.ts:63 (polylineD)
- scenario: For a 10 px first subpath and a disconnected 90 px second subpath, draw from fraction 0.8 back to 0.1. The final sample evaluates to 0.09999999999999998, so the lift handler emits the arrival point on the second subpath, suppresses the move because the lift equals the requested end, then adds a line across the gap to the sample on the first subpath. The drawing should end on the second subpath.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: final sample recomputed instead of using the exact end
- confidence: sure

## Open projection can select a lift side that station lookup refuses
- where: packages/geom/src/track/run.ts:112 (trackRun)
- scenario: Use a left-to-right run over the second half of `M0 0 H100 M200 0 H300`. Open projection of (100, 0) finds the underlying lift's before side and returns f=0 with that side. Looking up that station with open and the returned side gives (200, 0) because the run forces its interior side at f=0. A slice over the same half has the same mismatch.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts
- size: function
- cause: explicit lift side overwritten at an open endpoint
- confidence: sure

## Pen lifts count as bends between disconnected straight segments
- where: packages/geom/src/track/shift.ts:17 (bendSide)
- scenario: Measure M0 0 H100 M200 0 V100. Neither segment bends, but the sampled tangent jumps from (1, 0) to (0, 1) across the pen lift. Its difference dotted into the first segment's normal is -1, so bendSide reports a bend away from the normal.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: accumulated tangent differences span pen lifts
- confidence: sure

## An outward offset of a closed polygon jumps at its corners
- where: packages/geom/src/track/shift.ts:78 (shiftTrack)
- scenario: Shift the clockwise square M0 0 H100 V100 H0 Z outward by 10 px. Just before the first corner the offset tends to (100, -10), while at the corner it jumps to (110, 0). The length table charges for the connecting chord but station lookup never traverses it. The same gap appears at the closing seam even though the result declares itself closed.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/path.ts, packages/geom/src/track/shape.ts
- size: design
- cause: chord-length table spans discontinuous offset normals
- confidence: sure

## A shifted partial ellipse can fold when followed past its endpoint
- where: packages/geom/src/track/shift.ts:78 (shiftTrack)
- scenario: Take an ellipse with radii 100 and 50 over a narrow arc around its top, then offset it inward by 30 px. The bounded stretch is regular and shiftTrack accepts it. Following the offset with open stations reaches the right tip, whose curvature radius is 25 px. The offset folds there while at still returns the base ellipse's forward tangent.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: fold check covers only the bounded interval
- confidence: sure

## Writable arc metadata can desynchronize drawing from track geometry
- where: packages/geom/src/track/arc.ts:17 (ArcTrackShape)
- scenario: Build a radius-50 quarter circle, then assign 100 to its exposed arc.radius. The assignment typechecks. Stations and length retain radius 50, but trackShapeD uses radius 100 with the original endpoints, so the SVG traces a different curve. Ellipse metadata exposes the same writable construction state.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/ellipse.ts
- size: design
- cause: readonly property exposes a mutable construction record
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

<!-- done: 8 findings, files read: 10 -->
