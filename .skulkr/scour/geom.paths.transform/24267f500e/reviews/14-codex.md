## A large scale moves the implicit start of an origin-free polygon
- where: packages/geom/src/paths/transformPath.ts:100 (transformPolygon)
- scenario: Apply a pure scale to an origin-free path that begins with L so its explicit endpoint exceeds ORIGIN_THRESHOLD. Translation is zero, so automatic rebasing selects an origin from the explicit coordinates and the implicit start moves to that origin. The scaled line should still start at (0, 0).
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero translation bypasses the implicit start origin
- confidence: sure

## Transforming a narrow rect can drop a visible translation from shear
- where: packages/geom/src/paths/transformPath.ts:33 (transformPath)
- scenario: Transform a zero-width rect at x = 100 using [1, 1, 0, 1, 0, 0]. The vertical edge stays axis aligned, so the rect branch runs, but its y coordinate stays unchanged. Both endpoints should move down 100 units.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: axis alignment shortcuts the full map of the first corner
- confidence: sure

## Spiro reshaping can add the old path origin to the new curve
- where: packages/geom/src/paths/spiroPath.ts:118 (spiroToPath)
- scenario: Reshape a spiro path with an origin such as (20000, 0) so its new points lie wholly near (100, 100). The spiro editor passes the old polygon as like. anchorsToPath builds origin-free coordinates for the new curve but retains like.origin when the builder produces no origin. The curve and the points read back from it are then offset by 20000 units instead of landing at the edited positions.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorWrite.ts
- size: line
- cause: stale template origin survives coordinate replacement
- confidence: sure

## Symmetry checking can enumerate permutations of coincident subpaths
- where: packages/geom/src/paths/symmetryPairing.ts:154 (pairAnchors)
- scenario: Reflect a compound path containing 14 identical copies of a line on the reflection axis, followed by an open triangular run on one side and a closed triangular run at its reflected positions on the other. Every anchor has a positional candidate, but the triangular runs cannot pair because the closing edge has no image. The search reaches that same failure for every permutation of the 14 line copies. The symmetry query should reject the unmatched topology without hanging on the independent coincident lines.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: global backtracking retries independent subpath assignments
- confidence: sure

## Tween endpoints lose drawn dots
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween from a path containing a stroke dot, such as M5 5 L5 5 rendered with a round cap. The default cubic conversion drops the zero-length drawn segment, so even at(0) omits the visible dot. The endpoint should reproduce the starting stroke.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: contour conversion omits drawn zero-length strokes
- confidence: sure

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

<!-- done: 5 findings, files read: 14 -->
