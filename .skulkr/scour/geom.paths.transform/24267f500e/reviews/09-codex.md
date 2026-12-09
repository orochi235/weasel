## A closed two-point Spiro spline loses its return segment
- where: packages/geom/src/paths/spiro.ts:244 (solveSpiro)
- scenario: Solve two distinct points with closed=true → the solver returns just the outgoing segment, so spiroToPath closes with a line along the same chord. The documented closed solve includes the return segment and can curve around both points.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closed flag gated on three points
- confidence: sure

## Implicit path starts move during a linear transform that picks an origin
- where: packages/geom/src/paths/transformPath.ts:82 (transformPolygon)
- scenario: Apply a scale of 2 to a path whose first command is L to (100000000, 0) and whose origin is absent → originFor picks the mapped endpoint and the implicit start moves to (200000000, 0), erasing the segment. The mapped start should remain (0, 0). A zero translation can trigger the same issue through translatePath.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero mapped origin treated as absent
- confidence: sure

## Rotating a small rectangle at a large offset can collapse its corners
- where: packages/geom/src/paths/transformPath.ts:46 (transformPath)
- scenario: Transform a unit rect at (0, 0) with [0, 1, -1, 0, 1e16, 1e16] → adding the rotated unit offsets to the translated corner rounds all four points to the same double before origin rebasing. The polygon should retain unit offsets from its origin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rebasing after adding small offsets to a large translation
- confidence: sure

## Tweening a stroked dot drops it even at the endpoints
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween a round-capped path containing M5 5 L5 5 to another path → pathToCubicContours defaults to dropping dots, so at(0) loses the visible dot. A match against another dot also loses the target at at(1).
- evidence: read
- severity: medium
- fix:
- size: line
- cause: contour conversion uses the default that drops dots
- confidence: sure

## A closing edge appears abruptly halfway through an open-to-closed tween
- where: packages/geom/src/paths/tweenPaths.ts:232 (lerpContour)
- scenario: Tween M0 0 L10 0 L10 10 to the same triangle with Z and autoAlign=false → just below t=0.5 the stroke ends around (5, 5), but at t=0.5 Z adds an immediate edge from (5, 5) to (0, 0). The edge should grow continuously as its endpoints interpolate.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: closure switches independently of the interpolated closing segment
- confidence: sure

## Reading or growing an end can overflow the stack on repeated anchors
- where: packages/geom/src/paths/tugPathEnd.ts:149 (tailFrame)
- scenario: Read the end frame of a path with a line followed by thousands of repeated endpoint anchors, as can be produced from stationary samples → each zero-length tail requires another recursive call and a slice of the remaining anchor array. A sufficiently long run throws or exhausts memory before reaching the line whose tangent applies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive traversal copies every shorter prefix
- confidence: sure

## A straight extension can overwrite the previous stroke segment
- where: packages/geom/src/paths/tugPathEnd.ts:211 (placeTail)
- scenario: Call extendPathEnd on a line from (0, 0) to (10, 0) with one straight piece from (10, 0) to (10, 10) → the old endpoint moves and the result is a diagonal, discarding the original line. The supplied piece starts at the end and should append as a right-angle turn.
- evidence: read
- severity: low
- fix:
- size: function
- cause: straight pieces merge without checking their directions
- confidence: sure

## Resizing a beveled polygon can miss the target bounding box
- where: packages/geom/src/paths/transform.ts:64 (fitPathToRect)
- scenario: Double the width of a diamond with a small bevel at its left and right tips and keep its height → the input bounds include the bevel cuts, but the result recomputes those cuts along the stretched edges at a setback scaled by √2. Their horizontal setbacks differ from twice the original horizontal setbacks, so the resulting bounds miss the target.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: fitting measured geometry then transforming unexpanded corners
- confidence: sure

## A Spiro point index can refer to an anchor removed by serialization
- where: packages/geom/src/paths/spiroPath.ts:100 (contourAnchors)
- scenario: Write a closed contour with a first point at (1000, 0) of kind left, a corner at (1010, 0), and a last point at (1000 + 2⁻²⁰, 0) of kind right. The incoming segment to the last point is written as a cubic and the closing segment is straight. The endpoints differ during indexing but coincide in float32, so pathToAnchors folds the last anchor into the first and spiroContoursOf rejects the emitted index. Later contours also get incorrect base indices.
- evidence: read
- severity: low
- fix:
- size: function
- cause: anchor indexing precedes float32 quantization
- confidence: sure

## Removing the only stroked subpath drops the explicit open-fill setting
- where: packages/geom/src/paths/snipPath.ts:122 (withOthersAsHeld)
- scenario: Snip a single line marked openFill='none' using a cutter that touches its end → the empty remainder keeps fillRule but loses openFill via joinPaths([]). A caller continuing the same path with a new open contour gets the global default fill behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fill metadata reconstructed from surviving pieces
- confidence: sure

## Splitting returns phantom subpaths for empty streams and leading closes
- where: packages/geom/src/paths/splitSubpaths.ts:35 (placeSubpaths)
- scenario: Split empty commands or split Z M0 0 L10 0 → the first returns one empty path and the second returns a Z-only path before the real line. Neither stream prefix opens a subpath, so callers using result positions or length get an extra entry.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional emission of slices without anchors
- confidence: sure

## An early stationary split cannot recover the original cubic controls
- where: packages/geom/src/paths/spanFit.ts:36 (fitCubicThroughDeletion)
- scenario: Split the collinear cubic with x controls [3, -125, 3843, 11907] and y=0 at t=1/64, then delete the added anchor. The curve turns around there and both split handles coincide with the anchor, so impliedSplit returns null. The fit searches only t≥0.02 and never evaluates the original split parameter, forfeiting the promised exact recovery.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounded search relies on nonzero handles to infer early splits
- confidence: likely

## A repeated line anchor disappears from the zigzag alternation
- where: packages/geom/src/paths/zigzagPath.ts:33 (zigzagPath)
- scenario: Zigzag M0 0 L10 0 L10 0 L20 0 at size=2 and ridges=0 → the second anchor at x=10 is dropped before sampling, so x=20 is pushed to the positive side. Alternating over every anchor as documented would give x=10 two opposite displacements and x=20 a negative one.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/contourSamples.ts, packages/geom/src/paths/cubicContours.ts
- size: function
- cause: shared contour conversion removes zero-length line segments before sampling
- confidence: sure

## Files read

packages/geom/src/paths/snipPath.ts
packages/geom/src/paths/spanFit.ts
packages/geom/src/paths/spiro.ts
packages/geom/src/paths/spiroPath.ts
packages/geom/src/paths/splitByClosure.ts
packages/geom/src/paths/splitSubpaths.ts
packages/geom/src/paths/transform.ts
packages/geom/src/paths/transformPath.ts
packages/geom/src/paths/tugPathEnd.ts
packages/geom/src/paths/tweenPaths.ts
packages/geom/src/paths/winding.ts
packages/geom/src/paths/zigzagPath.ts

<!-- done: 13 findings, files read: 12 -->
