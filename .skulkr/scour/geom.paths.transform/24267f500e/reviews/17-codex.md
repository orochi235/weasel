## Tween endpoints erase stroked dots
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween from `M5 5 L5 5 M10 10 L20 10` with a round stroke cap. The first contour renders as a dot, but it disappears even at `at(0)` because the contour reader defaults to dropping drawn points. The endpoint should still draw the dot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: contour extraction omits keepDots
- confidence: sure

## Float32 rounding defeats straight-run recognition
- where: packages/geom/src/paths/straightCubic.ts:28 (straightRun)
- scenario: Pass the cubic from `pathFromD('M0 0 C0.1 0.3 0.2 0.6 1 3')` through the crossing detector. Its authored controls lie on one line, and their stored rounding puts them about 10⁻⁸ off it. The roughly 10⁻¹⁵ threshold rejects the straight run, so the detector bypasses its straight-run handling for this ordinary decimal SVG input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tolerance uses double precision for stored float32 controls
- confidence: sure

## A curvature tug collapses when the pointer completes a full turn
- where: packages/geom/src/paths/tugPathEnd.ts:99 (lengthToward)
- scenario: In curvature mode, drag around the extension circle until its length is just short of a full turn, then return the pointer to the original endpoint. Tug passes the prior length as `near`. The zero pointer displacement takes the tangent shortcut and returns zero, so the extension disappears at the exact point where the full circle should finish.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chord-length shortcut runs before unwrapping the tracked turn
- confidence: sure

## An anisotropic affine map can pass the symmetry check for a rounded rectangle
- where: packages/geom/src/paths/symmetryPairing.ts:42 (cornerLands)
- scenario: Check a 200-by-100 rectangle with radius-10 round corners under `(x, y) → (2y, x/2)` about its center. The map swaps the sides, maps all four anchors to suitable partners, and has determinant magnitude one, so the check accepts. The cut points 10 units down the vertical edge and 10 along the horizontal edge map to setbacks of 20 and 5, so the rounded path does not land on itself.
- evidence: read
- severity: low
- fix:
- size: design
- cause: determinant scale stands in for directional setback lengths
- confidence: sure

## Overlap cuts miss the shared end at a straight cubic’s turnaround
- where: packages/geom/src/paths/straightOverlaps.ts:39 (curvedOverlapCuts)
- scenario: Compare a horizontal cubic from x=0 back to x=0 with both controls at x=40 and a horizontal line from x=10 to x=40. The cubic turns at x=30 and overlaps the line from x=10 to x=30. The overlap check only tests segment endpoints, of which only x=10 lies on the other segment. It emits no cuts, leaving the shared stretch unsplit for `mergeRegion`.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/straightCubic.ts
- size: function
- cause: overlap endpoints are restricted to command endpoints
- confidence: sure

## Translation can move corner specs to different anchors when a closing curve folds
- where: packages/geom/src/paths/transform.ts:29 (translatePolygonCopy)
- scenario: A polygon starts at x=1000 and closes with a cubic ending one float32 step later at x=1000.00006103515625, at the same y, followed by a second contour with editable corners. Translate by (1000, 0). Both x values round to 2000, so the closing curve’s endpoint now folds onto the first anchor. Translation leaves the corner array indexed as before, shifting the second contour’s specs by one anchor. The origin-free branch of `transformPath` has the same problem.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: coordinate conversion changes anchor numbering without remapping corner specs
- confidence: sure

## Spiro tolerance checks miss errors introduced when the cubic is stored
- where: packages/geom/src/paths/spiroPath.ts:126 (spiroToPath)
- scenario: Convert two smooth points (0, 1000.01) and (100, 1000.01) in one open contour at tolerance 1e-9. Its Euler segment is flat and the unrounded cubic passes the check. With no supplied origin at these coordinates, the stored cubic runs at y=1000.010009765625, around 98 times the permitted absolute error of 1e-7 from the solved segment. The result misses the requested tolerance without warning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tolerance is checked before the float32 write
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

<!-- done: 7 findings, files read: 15 -->
