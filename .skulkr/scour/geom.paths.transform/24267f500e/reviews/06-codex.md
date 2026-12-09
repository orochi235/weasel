## Deleting a near-end split anchor can fail to restore the original cubic
- where: packages/geom/src/paths/spanFit.ts:36 (fitCubicThroughDeletion)
- scenario: Split a curved cubic at t = 0.01 and delete the inserted anchor. The split search excludes the parameter that gives an exact fit, so the routine starts its limited refinement passes from a fit to a different parameterization.
- evidence: read
- severity: medium
- size: function
- cause: hard-coded interior search bounds
- confidence: likely

## Fractional spiro anchor indices can throw
- where: packages/geom/src/paths/spiroPath.ts:124 (spiroContoursOf)
- scenario: A path with two anchors and metadata `at = [0, 0.5]` passes the ordering and upper-bound checks, then throws reading x from an undefined anchor. Invalid metadata should return null.
- evidence: read
- severity: medium
- size: line
- cause: missing integer index validation
- confidence: sure

## Splitting a path that begins with a drawing command omits its implied move
- where: packages/geom/src/paths/splitSubpaths.ts:45 (placeSubpaths)
- scenario: A command stream starting with L opens a subpath at the initial pen, but the callback skips recording that pen because the first command index equals cmdStart. The resulting subpath still starts with L, despite the documented explicit M and its -1 source mapping.
- evidence: read
- severity: low
- size: line
- cause: first implicit opening gated by previous-subpath check
- confidence: sure

## Splitting large implicit subpaths can exceed the JavaScript argument limit
- where: packages/geom/src/paths/splitSubpaths.ts:37 (placeSubpaths)
- scenario: A closed contour followed by 100,000 line commands without an intervening move creates an implicit subpath. Emitting it spreads 200,000 coordinates into Float32Array.of, which can throw RangeError instead of returning the split paths.
- evidence: read
- severity: medium
- size: function
- cause: unbounded buffer spread into function arguments
- confidence: sure

## Snipping one contour drops untouched move-only subpaths
- where: packages/geom/src/paths/snipPath.ts:102 (snipPathAt)
- scenario: Snip a horizontal line crossed at its midpoint from a compound path that also contains a separate move-only subpath for a pen anchor. The result loses the separate anchor because the segment parser discards runs without segments, despite the documented preservation of other subpaths.
- evidence: read
- severity: low
- size: function
- cause: rebuilding every subpath from drawable segments
- confidence: sure

## Affine maps leave the implicit initial pen at zero
- where: packages/geom/src/paths/transformPath.ts:57 (transformPolygon)
- scenario: Translate the encoded path L(10,0) by (5,5). The output draws from (0,0) to (15,5), whereas translating the whole original segment should draw from (5,5) to (15,5). The same failure occurs through the ordinary copy branch of translatePath.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/transform.ts
- size: function
- cause: transforming stored coordinates without materializing the implied initial move
- confidence: sure

## Rotating a distant rect can retain an origin with autoOrigin disabled
- where: packages/geom/src/paths/transformPath.ts:39 (transformPath)
- scenario: Rotate a rect near x = 100000 by 90 degrees with autoOrigin false. The temporary polygon picks an origin before the transform sees the option, and the result preserves that origin despite the requested origin-free output.
- evidence: read
- severity: low
- size: function
- cause: unconditional origin selection during rect promotion
- confidence: sure

## Closing a two-point spiro leaves its return edge unsolved
- where: packages/geom/src/paths/spiro.ts:244 (solveSpiro)
- scenario: Call solveSpiro with closed true and two corner points. It returns only the forward segment despite the API promising a return segment for a closed curve. spiroToPath still emits Z for those same points, so its drawing includes a return edge the solver never supplied.
- evidence: read
- severity: low
- size: function
- cause: treating closed two-point inputs as open
- confidence: sure

## A closed spiro can emit anchor indices that its reader rejects
- where: packages/geom/src/paths/spiroPath.ts:96 (spiroToPath)
- scenario: Convert a closed contour of corner points at (0,0), (10,0), (10,10), and (0,0). The incoming segment to the repeated last point is encoded as a cubic. The reader folds that final anchor onto the first, so its recorded index is out of range and spiroContoursOf rejects metadata from spiroToPath itself.
- evidence: read
- severity: medium
- size: function
- cause: counting anchors before closing-curve folding
- confidence: sure

## Spiro subdivision silently returns pieces that exceed the requested tolerance
- where: packages/geom/src/paths/spiroPath.ts:43 (cubicPieces)
- scenario: Convert a visibly bending smooth contour with a tolerance below the approximation error of all candidates through 16 pieces. For example, zero requests an exact cubic representation of an Euler spiral, which the pieces cannot provide. The writer returns the last approximation with no indication that it exceeded the specified maximum deviation.
- evidence: read
- severity: low
- size: function
- cause: fixed subdivision cap with unconditional return
- confidence: sure

## A tangent extension can reuse the old closing handle
- where: packages/geom/src/paths/tugPathEnd.ts:201 (appendPieces)
- scenario: Decode a contour with a curved closing edge to anchors, mark it open, and tug its last endpoint in tangent mode. The old closing outHandle still exists. Appending a two-point piece leaves it attached, so encoding the edited anchors draws the extension as a cubic with that old control rather than a straight tangent.
- evidence: read
- severity: low
- size: line
- cause: retaining unused endpoint handle when appending a line
- confidence: sure

## Tween auto-alignment can change the target's nonzero fill
- where: packages/geom/src/paths/tweenPaths.ts:107 (matchContours)
- scenario: Tween from a nonzero compound path with a square hole to the same geometry with both squares wound in the same direction. The default matcher reverses the target's inner square to match the source while keeping the outer square's direction. At t = 1 the result still has a hole where the target is solid.
- evidence: read
- severity: medium
- size: design
- cause: choosing contour directions independently of their contribution to fill
- confidence: sure

## An appearing closed contour leaves a degenerate stroke at the start of a tween
- where: packages/geom/src/paths/tweenPaths.ts:66 (prepareTween)
- scenario: Tween a path with one contour to a path with an extra closed contour and draw the t = 0 frame with a stroke that renders degenerate contours. The extra contour is written as coincident segments at its centroid instead of being absent, and command consumers see extra anchors even at the promised exact endpoint.
- evidence: read
- severity: low
- size: function
- cause: emitting collapsed placeholder contours at exact endpoints
- confidence: sure

## Reversing a contour can erase the corner on an explicit closing anchor
- where: packages/geom/src/paths/winding.ts:123 (reversePath)
- scenario: Draw M, an outgoing C, two L commands with the last returning exactly to M, then Z. Give only the last L anchor a round corner. The corner resolver reads that explicit closing anchor's spec as a fallback for the start. Reversal uses the original M as the source of the new M and never uses the last L anchor as a source, so the corner disappears and the reversed outline changes.
- evidence: read
- severity: medium
- size: function
- cause: omitting the coincident closing anchor from the reverse mapping
- confidence: sure

## Inserting a spiro point can change the kind of an untouched point in another contour
- where: packages/geom/src/paths/spiroPath.ts:159 (spiroContoursFromControl)
- scenario: Two contours begin at the same coordinates with different kinds. Insert a point elsewhere in either contour so the total count changes. Both shared starts now get the kind of the first one because the position table stores only a single kind per coordinate.
- evidence: read
- severity: medium
- size: function
- cause: collapsing distinct points into one position lookup entry
- confidence: sure

## Nonuniform scaling redraws round corners instead of transforming them
- where: packages/geom/src/paths/transformPath.ts:59 (transformPolygon)
- scenario: Scale a square with an interior round-corner setback of 10 by 4 on x and 1 on y. The transformed corner should meet the horizontal edge 40 units from the anchor and the vertical edge 10 units away. The result reapplies a single radius of 20 and meets both edges 20 units away, changing the silhouette relative to the affine map.
- evidence: read
- severity: medium
- size: design
- cause: representing a nonuniformly transformed corner with one scaled radius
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

<!-- done: 16 findings, files read: 12 -->
