## A cutter just inside the end of a long stroke is treated as an endpoint touch
- where: packages/geom/src/paths/snipPath.ts:91 (snipPathAt)
- scenario: Snip a 100,000-unit horizontal drafting line from (0,0) with a perpendicular cutter at x=0.005 and a probe at its middle. The intersection is at t=5e-8, so it is thrown out as if the cutter met the endpoint. The entire line is removed, including the 0.005-unit stub on the other side of the cutter, which should survive and is visible at sufficient zoom.
- evidence: read
- severity: low
- size: function
- cause: endpoint tolerance measured in segment parameter units
- confidence: sure

## A cubic ending on a diagonal line can miss its crossing
- where: packages/geom/src/paths/straightCubic.ts:82 (lineCurveCrossings)
- scenario: Cross the line from (0,0) to (6,8) with the cubic (3,1), (4,1), (4,2), (3,4). The cubic ends at the middle of the line at an angle. Normalizing the line gives (0.6,0.8), and the signed distance at (3,4) rounds to -4.44e-16. The other three distances are negative, so the whole curve is classified on one side and the endpoint crossing is missed.
- evidence: read
- severity: medium
- size: function
- cause: exact sign test after normalizing the line
- confidence: sure

## Tweening loses stroked dots even at the endpoints
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween a path containing a round-capped dot drawn as `M5 5 L5 5` to a translated copy. Both calls to the contour reader use the default that discards dots, so `at(0)` and `at(1)` return empty paths where the input strokes show a dot.
- evidence: read
- severity: medium
- size: line
- cause: contour reader drops rendered zero-length strokes by default
- confidence: sure

## Deleting a split anchor cannot restore a cubic with a short nonzero end handle
- where: packages/geom/src/paths/spanFit.ts:77 (fitSpan)
- scenario: Split the cubic from (0,0) to (100000,0) with controls (0,0.01) and (50000,5000) at t=0.5, then delete the inserted anchor. The expected first control is (0,0.01). The split's first control is (0,0.005), so only its nonzero upward direction is tried, and the fitter imposes a 0.1 minimum length on the reconstructed handle even at the exact split parameter. The original cubic cannot come back.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/schneiderFit.ts
- size: function
- cause: generic handle-length floor used for exact reconstruction
- confidence: sure

## Coincident smooth spiro points introduce a hard corner
- where: packages/geom/src/paths/spiro.ts:109 (sides)
- scenario: In an open spiro contour, move the third of four smooth points onto the second so the points are (0,0), (100,0), (100,0), (100,100). The coincident segment makes both middle points look like free ends to the solver. Each adjacent spiral starts with its own chord heading and already meets its independent zero-curvature conditions, so the path leaves the shared position at a right angle to its arrival despite both points being smooth.
- evidence: read
- severity: medium
- size: design
- cause: zero-length segment disconnects the neighboring curve constraints
- confidence: sure

## Files read

packages/geom/src/paths/snipPath.ts
packages/geom/src/paths/spanFit.ts
packages/geom/src/paths/spiro.ts
packages/geom/src/paths/spiroPath.ts
packages/geom/src/paths/splitByClosure.ts
packages/geom/src/paths/splitSubpaths.ts
packages/geom/src/paths/straightCubic.ts
packages/geom/src/paths/straightOverlaps.ts
packages/geom/src/paths/symmetryPairing.ts
packages/geom/src/paths/transform.ts
packages/geom/src/paths/transformPath.ts
packages/geom/src/paths/tugPathEnd.ts
packages/geom/src/paths/tweenPaths.ts
packages/geom/src/paths/winding.ts
packages/geom/src/paths/zigzagPath.ts

<!-- done: 5 findings, files read: 15 -->
