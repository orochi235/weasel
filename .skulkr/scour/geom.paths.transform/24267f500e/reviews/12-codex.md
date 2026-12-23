## Axis-aligned transforms misplace degenerate rectangles under shear
- where: packages/geom/src/paths/transformPath.ts:33 (transformPath)
- scenario: Apply the x-shear [1, 0, 2, 1, 0, 0] to a zero-height rectangle at (10, 20) of width 30. Its horizontal segment stays axis-aligned and should start at (50, 20), but the rect fast path drops the shear contribution to its base point and starts at (10, 20). A zero-width rectangle has the analogous failure under y-shear.
- evidence: read
- severity: medium
- size: line
- cause: omitted off-diagonal terms in base-point transform
- confidence: sure

## Auto-rebasing moves an implicit start during a scale about the origin
- where: packages/geom/src/paths/transformPath.ts:100 (transformPolygon)
- scenario: Scale an origin-free PolygonPath containing just L(10000, 0) by two about (0, 0). The endpoint becomes (20000, 0) and triggers origin selection, but the special case for an implicit start is skipped because translation is zero. The picked origin is the only stored point, so the line now starts at its own end instead of (0, 0).
- evidence: read
- severity: medium
- size: function
- cause: implicit origin protected only when translation is nonzero
- confidence: sure

## A curvature tug snaps back to a short arc just after one full turn
- where: packages/geom/src/paths/tugPathEnd.ts:108 (lengthToward)
- scenario: Drag a curved endpoint around its curvature circle, with the previous sample just shy of a full turn, then move the pointer a few degrees past the starting point. The principal angle becomes small and positive and the maximum allowed turn count falls to zero. The result jumps from nearly a full circumference to a few degrees of growth instead of stopping and staying at the full-turn limit.
- evidence: read
- severity: medium
- size: function
- cause: branch filtered before clamping the unwrapped distance
- confidence: sure

## Tween endpoints drop visible round-cap dots
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween an ordinary outline to a compound path that also contains M5 5 L5 5. With a round stroke cap the second shape has a visible dot. at(1) omits that subpath because the contour reader defaults to dropping dots, so the documented endpoint geometry does not match. This occurs before contour matching and involves a drawn zero-length segment.
- evidence: read
- severity: medium
- size: line
- cause: contour reads omit drawn dots
- confidence: sure

## Symmetry search can enumerate factorially many unrelated pairings
- where: packages/geom/src/paths/symmetryPairing.ts:154 (pairAnchors)
- scenario: Test reflection across x=0 on a compound path containing twelve overlaid open line subpaths on the mirror axis, followed by a line from (1, 0) to (2, 0) and isolated moves at (-1, 0) and (-2, 0). Every point has candidates, but the final line has no reflected segment. The search discovers that same failure for every permutation of the twelve earlier lines, making an interactive symmetry check effectively hang instead of returning null promptly.
- evidence: read
- severity: medium
- size: design
- cause: unrestricted backtracking across independent subpaths
- confidence: sure

## An inserted Spiro point can inherit an occupied point’s kind
- where: packages/geom/src/paths/spiroPath.ts:209 (spiroContoursFromControl)
- scenario: Use the Spiro point insertion drag to land a new smooth point on an existing corner, or within the same 0.001-unit position bucket, after that corner in contour order. The first anchor consumes the one old corner kind and the next anchor reuses it through the clamped index. The inserted point becomes a corner instead of using the smooth fallback, even though the insertion tool created it as smooth.
- evidence: read
- severity: low
- size: line
- cause: exhausted position buckets repeat their final kind
- confidence: sure

## Deleting a split at an early cubic cusp changes the original curve
- where: packages/geom/src/paths/spanFit.ts:71 (fitSpan)
- scenario: Split the cubic with Bézier controls (3,-1), (-125,63), (3843,-3969), (11907,250047), all divided by 1024, at t=1/64 and then delete the inserted anchor. This cubic traces (3(64t−1)²,(64t−1)³)/1024, so the two handles at the split coincide with the cusp. impliedSplit rejects that pair and the fitter only tries parameters from 0.02 to 0.98, missing the exact split and refitting the controls instead of restoring the original cubic.
- evidence: read
- severity: low
- size: function
- cause: split inference requires nonzero derivative and fallback excludes near-end splits
- confidence: likely

## Files read

packages/geom/src/paths/snipPath.ts
packages/geom/src/paths/spanFit.ts
packages/geom/src/paths/spiro.ts
packages/geom/src/paths/spiroPath.ts
packages/geom/src/paths/splitByClosure.ts
packages/geom/src/paths/splitSubpaths.ts
packages/geom/src/paths/straightOverlaps.ts
packages/geom/src/paths/symmetryPairing.ts
packages/geom/src/paths/transform.ts
packages/geom/src/paths/transformPath.ts
packages/geom/src/paths/tugPathEnd.ts
packages/geom/src/paths/tweenPaths.ts
packages/geom/src/paths/winding.ts
packages/geom/src/paths/zigzagPath.ts
<!-- done: 7 findings, files read: 14 -->
