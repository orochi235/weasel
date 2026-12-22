## Joining an open moveto can change whether a drawable contour fills
- where: packages/geom/src/paths/pathOrigin.ts:193 (holdsOpenSubpath)
- scenario: Join a part containing only `M0 0` with `openFill: 'none'` ahead of an open triangle whose rule is `'close'`. The moveto is treated as the first open contour and its fill setting suppresses the triangle's fill, although the moveto has no drawable region.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: a moveto alone participates in fill-rule selection
- confidence: sure

## Reach skips a distinct nearby boundary at ordinary drawing coordinates
- where: packages/geom/src/paths/reachPath.ts:147 (crossingPieces)
- scenario: Extend the last end of a horizontal line from x=9990 to x=10000 toward a vertical stroke at x=10000.005, with both paths stored without an origin and no other boundary ahead. The target is representable in float32, but its forward distance is below the 0.01 touching cutoff. Reach returns null where the first distinct stroke should stop the extension.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the threshold for rediscovering the start applies to every forward hit
- confidence: sure

## Resampling can erase a collinear reversal
- where: packages/geom/src/paths/resamplePath.ts:223 (fitPiece)
- scenario: Resample the open polyline with x coordinates 0, 80, 20, 100 on y=0, with count 2 and keepCorners false. Both endpoint headings point right and every sample is on the chord, so the result is one line from 0 to 100 even at tiny tolerance. It loses the 60-unit retraced portion and changes the walk length from 220 to 100.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: a chord proximity test ignores the order of samples along it
- confidence: sure

## The bounded cubic fit moves a handle away from a better solution
- where: packages/geom/src/paths/schneiderFit.ts:248 (heldAboveFloor)
- scenario: Fit samples (0,0), (6,1), (12,0) with start tangent (0,0), backward end tangent (-1,0), params [0,0.5,1] and zero refinement passes. The normal equations give zero lengths, so the chord-third fallback moves the end handle four units backward and predicts x=4.5 at the middle sample. Holding the end handle at the floor predicts x almost exactly 6 under the same constraints.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the solver skips the case where both lengths should be at their lower bounds
- confidence: sure

## Simplification drops a corner spec on an interior coincident stop
- where: packages/geom/src/paths/simplifyPath.ts:140 (fitStops)
- scenario: Simplify an open path through (0,0), (20,0), (20,0), (20,20), with a positive corner spec only on the second copy of (20,0). Both coincident anchors are stops, but the first run copies only the first stop's spec and the zero-length run to the second copy is skipped. The remaining corner at (20,0) loses the spec that the second stop was preserved to carry.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: metadata on skipped interior runs is never transferred
- confidence: sure

## Resampling strips rig weights from cubic control points
- where: packages/geom/src/paths/resamplePath.ts:111 (resamplePathTracked)
- scenario: Run the Resample action on a curved path whose every stored point is bound to a single joint, then move that joint. The action passes the returned origins to anchorDataPatch and remapSkin. Only the anchor endpoints have origins, so cubic controls lose their weights. Even a rigidly bound curve can distort when the joint moves its endpoints without its controls.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: provenance is populated only for decoded anchor endpoints
- confidence: sure

## Files read

packages/geom/src/paths/pathOrigin.ts
packages/geom/src/paths/pathStructure.ts
packages/geom/src/paths/pathToD.ts
packages/geom/src/paths/pointWelder.ts
packages/geom/src/paths/poiseHandles.ts
packages/geom/src/paths/puckerBloatPath.ts
packages/geom/src/paths/reachPath.ts
packages/geom/src/paths/repeatAlongPath.ts
packages/geom/src/paths/resamplePath.ts
packages/geom/src/paths/roughenPath.ts
packages/geom/src/paths/samePolygon.ts
packages/geom/src/paths/schneiderFit.ts
packages/geom/src/paths/segmentLength.ts
packages/geom/src/paths/segmentType.ts
packages/geom/src/paths/simplifyAnchors.ts
packages/geom/src/paths/simplifyPath.ts

<!-- done: 6 findings, files read: 16 -->
