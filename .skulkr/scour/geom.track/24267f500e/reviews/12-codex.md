## Ellipse projection can miss the closer of two separated minima
- where: packages/geom/src/track/ellipse.ts:127 (footBetween)
- scenario: Project the center onto an ellipse with radii 100 and 50 and clockwise directions from −0.8° to 179.4°. The closest point is the top, about 0.4 parameter degrees after the start. The bottom endpoint is about 0.3 parameter degrees from the bottom and wins the sampled comparison. The search refines only around that endpoint and returns a fraction at the far end instead of near the start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the best coarse sample is refined
- confidence: sure

## Ellipse projection disagrees with a circle at the same full-turn seam
- where: packages/geom/src/track/ellipse.ts:187 (ellipseShape.nearest)
- scenario: With equal radii, start and end at 0°, query a point directly outward from 12 o'clock, such as (0, −60) for radius 50 and center (0, 0). The bounded ellipse projection selects the last sample under its tie rule and reports fraction 1. The equivalent arc reports fraction 0. This can put the same pointer at opposite ends of a control when switching between equivalent shape constructors.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closed seam uses the partial arc endpoint tie rule
- confidence: sure

## A closed label hides an item whose start is still inside the first lap
- where: packages/geom/src/track/line.ts:51 (placeLineAlong)
- scenario: Lay items with widths [90, 30] on a closed track of length 100. The second item starts 90 px after the first item's start and is marked partly clipped by placeAlongRun. Its center is 105 px from that start, so placeLineAlong marks it undrawn even though its documented cutoff is one lap from the first item's start.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lap cutoff compares the item center instead of its start
- confidence: sure

## Open ellipse projection can stick to the wrong side of the unwrapping cut
- where: packages/geom/src/track/ellipse.ts:193 (ellipseShape.nearest)
- scenario: On a full ellipse with equal radii and start 0°, use open nearest with about 0.5 and a query on the ellipse at 359.8°. Both samples at the search boundaries represent 12 o'clock and beat the adjacent samples. The lower boundary wins the tie. Newton would step below it and gets clamped there, so the result snaps to fraction 0 even though the actual foot is just below fraction 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the periodic boundary is refined only on its selected side
- confidence: sure

## Drawing a zero-length stretch at a pen lift connects disjoint strokes
- where: packages/geom/src/track/pathData.ts:60 (polylineD)
- scenario: For the path M0 0 H10 M100 0 H110, draw trackShapeD(shape, 0.5, 0.5). It moves to (100, 0) on the outgoing side, then draws to (10, 0) because the equal fractions never enter the lift-crossing branch. A zero-length stretch should draw no connector.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mixed station sides for an empty interval
- confidence: sure

## A reversed band ending at a pen lift can draw a line across the gap
- where: packages/geom/src/track/pathData.ts:63 (polylineD)
- scenario: Reverse-draw from 1 to 0.1 on M0 0 H10 M100 0 H190, whose pen lift is at 0.1. The last sample computes 1 + (0.1 − 1), just below 0.1. The loop draws to the correct end of the second stroke and suppresses the move because the lift is the requested endpoint, then appends a line to the rounded sample on the first stroke. The band should end at (100, 0).
- evidence: read
- severity: medium
- fix:
- size: line
- cause: computed final sample crosses an exact endpoint
- confidence: sure

## A run can return a pen-lift side that its own station lookup cannot reach
- where: packages/geom/src/track/run.ts:118 (trackRun.nearest)
- scenario: Make a run over 0.5..1 of M0 0 H10 M100 0 H110, with side 'path'. Open-project (10, 0). The base projection returns the pen lift at 0.5 on its before side. The run returns f = 0 and side 'before', but run.at(0, result) forces the interior side at (100, 0). The same mismatch occurs in trackSlice over that stretch. The returned station needs to represent the selected foot, or the open projection needs to exclude the unreachable side.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts
- size: design
- cause: open projection includes both lift sides while endpoint lookup admits only the interior side
- confidence: sure

## Slicing an RTL line run can flip its normal
- where: packages/geom/src/track/slice.ts:21 (trackSlice)
- scenario: Create a run on a rightward horizontal line with direction 'rtl' and side 'path'. It reads leftward and stands up. Taking trackSlice(run, 0.25, 0.75) rebuilds a leftward line whose normal points down, so subsequent offsets place items on the opposite side.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: line specialization reconstructs the frame from endpoints
- confidence: sure

## A run's endpoint mapping can move a slice across a pen lift
- where: packages/geom/src/track/run.ts:84 (trackRun.toShape)
- scenario: On M0 0 H10 M100 0 H190, make an RTL run over fractions 0.1..1 so reading ends at the pen lift. run.at(1) reads the in-run side at (100, 0), while run.toShape(1) computes 1 − 0.9 and lands just before the lift. A caller using that mapping to slice the run's shape, as Jog's scrubShapeFor does, includes a fragment of the disconnected first stroke.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: affine endpoint evaluation misses the exact supplied fraction
- confidence: sure

## Bend detection counts a pen lift as a turn
- where: packages/geom/src/track/shift.ts:17 (bendSide)
- scenario: On M0 0 H50 M100 0 V50, the two drawn spans are both straight. The sample loop compares the first span's rightward tangent with the second's downward tangent and reports a bend away from the normal. SwatchGrid's ring plan can therefore choose an inward direction on a shape that never bends.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tangent differences are accumulated across pen lifts
- confidence: sure

## An inward ellipse offset survives at the documented fold limit
- where: packages/geom/src/track/shift.ts:44 (shiftTrack)
- scenario: Shift a full ellipse with radii 100 and 50 inward by 25 px. The shift reaches the curvature radius 50²/100 at both horizontal tips. Each sampled chord still advances over a finite interval even though speed vanishes at the tip. The function returns a track where the documented limit calls for null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: secant tests do not detect a stationary point of the offset curve
- confidence: sure

## An outward offset of a sharp corner counts an undrawn diagonal as length
- where: packages/geom/src/track/shift.ts:45 (shiftTrack)
- scenario: Shift M0 0 H50 V50 outward by 10. The translated horizontal leg approaches (50, −10) and the translated vertical leg starts at (60, 0). The length table counts a diagonal between them, but at still translates the base point and jumps across that diagonal. Items on the translated legs are spaced using length that has no corresponding stations on the track.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the offset length table joins a discontinuous normal at a preserved corner
- confidence: sure

## An extended shifted ellipse stops using arc length past a partial sweep
- where: packages/geom/src/track/shift.ts:55 (shiftTrack.toBaseOpen)
- scenario: Shift the top-right quarter of an ellipse with radii 100 and 50 outward by 20 and request open stations beyond 3 o'clock. The continued offset traverses regions of different curvature, but the conversion reuses the endpoint sample ratio for the whole continuation. In particular, advancing a full shifted perimeter from the endpoint need not return to it. Stations should stay spaced by the shifted curve's own length as they do within the sweep.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: endpoint-linear extrapolation is used for a curved parallel track
- confidence: sure

## Bounded stretch projection can miss a near pass within one continuous stroke
- where: packages/geom/src/track/slice.ts:99 (nearestContinuous)
- scenario: Slice M0 10 H-1025 L0 1 H4350 M0 0 H10 from zero to its pen lift, then project (0, 0). The whole shape's exact hit is on the second stroke, so projection searches the first stroke instead. The samples are about 100 px apart and miss the near pass around stroke length 2050. The first sample at (0, 10) wins and refinement stays near it, returning distance 10 where (0, 1) is 1 px away.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed whole-span sampling with refinement of only one interval
- confidence: sure

## Mutating exposed arc metadata makes slicing and drawing disagree with station lookup
- where: packages/geom/src/track/arc.ts:17 (ArcTrackShape)
- scenario: An editor can increment shape.arc.radius on a 100 px quarter circle because radius is writable through the public type. at and length still use the captured 100 px radius, while trackShapeD reads the new radius and trackSlice rebuilds on it. The exposed ellipse radii have the same problem. The shape should expose a consistent snapshot or prevent edits to that snapshot.
- evidence: read
- severity: low
- fix: packages/geom/src/track/ellipse.ts
- size: design
- cause: writable metadata is shared with readers while the geometry captures its values
- confidence: sure

## Editing a returned pen-lift point changes later stations but leaves projection behind
- where: packages/geom/src/track/path.ts:35 (pathShape.at)
- scenario: On M0 0 H10 M100 0 H110, get the point from at(0.5, { side: 'after' }) and translate that returned point in place, for example to position an overlay. The returned Point aliases the stored lift, so the next call sees the translated point while nearest still projects to the original stroke. Ordinary non-lift station points are freshly returned.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lift lookup exposes its stored mutable point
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

<!-- done: 16 findings, files read: 10 -->
