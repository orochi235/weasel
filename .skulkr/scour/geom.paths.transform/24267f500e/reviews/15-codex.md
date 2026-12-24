## A linear transform can move an implicit start through automatic rebasing
- where: packages/geom/src/paths/transformPath.ts:101 (transformPolygon)
- scenario: Scale an origin-free path beginning with L (100, 0) by a sufficiently large factor to cross the automatic origin threshold, with zero translation. The rebased path starts at the automatically chosen origin instead of remaining at (0, 0), shortening or erasing the first edge.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: implicit start only pins the origin for nonzero translation
- confidence: sure

## Symmetry search retries all permutations of coincident contours before rejecting an unrelated mismatch
- where: packages/geom/src/paths/symmetryPairing.ts:154 (pairAnchors)
- scenario: Reflect a compound path with 13 identical line subpaths on the reflection axis followed by a bent open subpath and its reflected points in a different connectivity order. Every anchor has candidates, but the final subpaths cannot pair their segments. The search revisits that same failure for every permutation of the 13 interchangeable lines, blocking the caller.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unrestricted backtracking across independent candidate sets
- confidence: sure

## Axis-aligned degenerate rectangles lose part of their transformed position
- where: packages/geom/src/paths/transformPath.ts:33 (transformPath)
- scenario: Apply [1, 1, 0, 1, 0, 0] to a zero-width rect at (10, 0) with height 20. Its vertical edge should move to (10, 10)–(10, 30). The extent test correctly keeps it a rect, but computing y without b*x leaves it at (10, 0)–(10, 20).
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rect position ignores off-diagonal terms
- confidence: sure

## Curvature tug snaps to zero length as the pointer completes a turn
- where: packages/geom/src/paths/tugPathEnd.ts:99 (lengthToward)
- scenario: Drag a curved endpoint around its circle of curvature until the pointer is back on the starting endpoint, with near set just below one circumference by the previous drag update. The bend test sees zero pointer displacement and returns zero instead of the full circumference, despite that being the allowed length nearest near.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bend cutoff uses chord distance before unwrapping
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

<!-- done: 4 findings, files read: 14 -->
