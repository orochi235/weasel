## Line–cubic crossings can miss an endpoint or invent two crossings at a tangency
- where: packages/geom/src/paths/straightCubic.ts:82 (lineCurveCrossings)
- scenario: On the line from (0,0) to (2,10), a cubic starting at (1,5) with its other controls at (1,6), (2,14), and (4,23) ends on the line at its start only. The normalized distance at (1,5) rounds to +1.11e-16, so that endpoint is missed. Conversely, against a horizontal run, a cubic with equally spaced x controls and y controls [12,-24,21,147] is tangent at t = 2/9. Its evaluated distance there is about -2.22e-16, so the code brackets two roots instead of excluding the tangency.
- evidence: read
- severity: medium
- size: function
- cause: exact sign tests on rounded distances
- confidence: sure

## Spiro fitting can silently miss a requested tolerance when the fitted controls are stored
- where: packages/geom/src/paths/spiroPath.ts:121 (spiroToPath)
- scenario: Fit an open two-point smooth spiro from (50,0) to (100.000003,0) with tolerance 1e-8. The double-precision fit is straight and passes the check in cubicPieces. Storing it in the origin-free Float32 path rounds the terminal x to 100. The endpoint is displaced by 3e-6, exceeding the roughly 5e-7 allowance before any interior error, and the call gives no warning.
- evidence: read
- severity: low
- size: design
- cause: tolerance checked before coordinate quantization
- confidence: sure

## Tweening drops zero-length subpaths that render as dots
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween a round-capped stroke containing M 10 10 L 10 10 to one containing M 20 20 L 20 20. The stroke tessellator renders each source subpath as a disc. prepareTween reads without keepDots, so neither disc appears even at its own endpoint. An isolated M still should contribute no stroke.
- evidence: read
- severity: medium
- size: line
- cause: contour reader called without keepDots
- confidence: sure

## A resize can make spiro metadata unreadable by folding the last point into the first
- where: packages/geom/src/paths/spiroPath.ts:148 (spiroContoursOf)
- scenario: Write a closed spiro contour with a left point at (0,0) and corner points at (100,0) and (0,50). The segment into the last point is stored as a cubic and the closing segment is straight, stored as Z. Resize it to zero height with fitPathToRect. The last cubic now ends at the first point, so pathToAnchors folds its endpoint into the first anchor. The stored at index for the last point is now out of range, and spiroContoursOf returns null instead of reading the transformed points.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/spiroPath.ts, packages/geom/src/paths/anchorWrite.ts
- size: design
- cause: spiro indices depend on whether a closing endpoint folds after transformation
- confidence: sure

## Overlap cutting misses shared ranges reached only between cubic endpoints
- where: packages/geom/src/paths/straightOverlaps.ts:39 (curvedOverlapCuts)
- scenario: Two horizontal cubics have x controls [0,40,40,5] and [40,0,0,35], as can happen when extending handles along a straight edge. Both double back. Their runs share a substantial interval around x = 20, but none of the four endpoint positions falls on the other run. The endpoint-based sharedStretch check returns null, leaving both cut lists empty even though these edges overlap.
- evidence: read
- severity: low
- size: function
- cause: overlap detection assumes cubic endpoints bound the traversed range
- confidence: sure

## Returning the drag pointer to its starting point can erase a nearly complete curvature turn
- where: packages/geom/src/paths/tugPathEnd.ts:99 (lengthToward)
- scenario: Drag a curved end around nearly a full turn, then release at the original end point. The Tug action passes the previous near-full-turn distance as near. Both a zero-length extension and a full turn land exactly at the pointer, so the full turn is the reachable answer nearest near. The zero pointer displacement fails endBends first, so lengthToward returns zero and the edit disappears. This occurs at the full turn itself, where the long arc can still reach the pointer.
- evidence: read
- severity: medium
- size: function
- cause: bend shortcut bypasses angle unwrapping at the origin of the drag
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

<!-- done: 6 findings, files read: 15 -->
