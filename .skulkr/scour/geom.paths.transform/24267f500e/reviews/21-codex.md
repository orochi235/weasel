## Tween endpoints drop visible round-cap dots
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween a stroke with a round-capped dot spelled `M5 5 L5 5` to another such stroke. Both contour reads discard the dot, so even `at(0)` and `at(1)` produce empty paths. The endpoint shapes should preserve the visible dots.
- evidence: read
- severity: medium
- size: line
- cause: contour conversion leaves keepDots disabled
- confidence: sure

## Curve-to-line crossings can discard a hit at the line's endpoint
- where: packages/geom/src/paths/straightCubic.ts:100 (lineCurveCrossings)
- scenario: Intersect a line from (0,0) to (1,6) with the cubic `M1 3 C2 5 0 7 1 9`. The cubic passes through the line's end at t=0.5, but the rounded projection is 1.0000000000000007. The range check discards the hit, which a caller such as `crossingsAmong` needs because it is interior to the cubic.
- evidence: read
- severity: low
- size: line
- cause: strict bounds on a rounded projection
- confidence: sure

## Overlap cuts miss the shared portion of a straight cubic that doubles back
- where: packages/geom/src/paths/straightOverlaps.ts:39 (curvedOverlapCuts)
- scenario: Compare `M0 0 C100 0 100 0 0 0` with `M50 0 L100 0`. The cubic runs out to x=75 and returns, sharing x=50 through x=75 with the line. The line's x=50 endpoint is the only endpoint on both segments, so the endpoint-based overlap search returns no stretch and inserts no cuts.
- evidence: read
- severity: medium
- size: function
- cause: overlap candidates omit straight-cubic turning points
- confidence: sure

## Coincident smooth Spiro points can introduce a right-angle kink
- where: packages/geom/src/paths/spiro.ts:109 (sides)
- scenario: Place four smooth points in an open contour at (0,0), (10,0), (10,0), and (10,10), as can happen when one point is dragged onto its neighbor. The zero-length middle segment is treated as an absent side at both points. The remaining segments independently solve to straight runs, leaving a right angle where the smooth contour promises tangent continuity.
- evidence: read
- severity: medium
- size: design
- cause: a zero-length segment disconnects the continuity equations
- confidence: sure

## Zigzag adds ridges to a bookkeeping curve at the closed seam
- where: packages/geom/src/paths/zigzagPath.ts:32 (zigzagPath)
- scenario: Write a closed anchor contour whose last distinct anchor returns to the first point through a curve using `anchorsToPath`. The writer adds a zero-length closing cubic so the two anchors stay distinct. With one ridge per segment, Zigzag reads that closing marker as an extra segment and emits two additional displaced points at the seam. The marker represents the close and should contribute no segment samples.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/zigzagPath.ts, packages/geom/src/paths/cubicContours.ts
- size: function
- cause: the keepEmpty contour read counts the closing marker as a drawn segment
- confidence: sure

## Symmetry accepts rounded corners under a transform that stretches their cuts
- where: packages/geom/src/paths/symmetryPairing.ts:46 (cornerLands)
- scenario: Pass a 20-by-10 rectangle with radius-2 rounded corners to `anchorSymmetry` with the affine map (x,y) → (2y,x/2), which exchanges the rectangle's axes and pairs its anchors. The determinant magnitude is 1, so the radius checks pass. The cuts have setbacks of 2 along both edges, but their images have setbacks of 4 and 1. The rounded path is therefore not its own image, contrary to the pairing.
- evidence: read
- severity: medium
- size: function
- cause: determinant scale drops the corner's directional scale factors
- confidence: sure

## A Spiro cubic can exceed the requested tolerance between probe points
- where: packages/geom/src/paths/spiroPath.ts:57 (piecesOf)
- scenario: Close a Spiro contour through two smooth points at (1,0) and (-1,0) and use tolerance 0.0043827. Each solved segment is a semicircle. Its fitted cubic's five measured errors are at most about 0.00438262 of arc length, so the solver keeps one cubic. At arc fraction 0.201 the error is about 0.00438283, above the accepted tolerance.
- evidence: read
- severity: low
- size: function
- cause: five fixed probes stand in for a maximum-error check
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
