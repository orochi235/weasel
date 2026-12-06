## Path solve returns success for a length the returned path cannot store
- where: packages/geom/src/constraints/pathConstraints.ts:49 (solvePathConstraints)
- scenario: With an explicit path origin of (1, 0), solve a horizontal segment from (65536, 0) to (65546, 0) with its first anchor fixed and a target length of 10.003. The solver reports convergence and returns the target in points, but writing the endpoint offset 65545.003 into the path's Float32Array rounds it back to 65545. Reading the returned path gives length 10, outside the default 0.001 tolerance.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: solve status computed before writing path coordinates
- confidence: sure

## Reversing a closed two-anchor curve can move an onPath constraint to the other arc
- where: packages/geom/src/constraints/pathsEdit.ts:164 (constrainPathsEdit)
- scenario: Build a closed lens from two cubic arcs between (0, 0) and (100, 0), with both controls at y=-40 on the first arc and y=40 on the return arc. Bind an anchor at (50, -30) on another subpath to segment [0, 1]. Reverse the lens with reverseSubpaths and pass the tracked origins. Each old lens anchor is both predecessor and successor of the other, so runsBackward records both as forward. The code keeps the remapped endpoint order and constrains the anchor to the upper arc instead of keeping it on the reversed lower arc.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts
- size: function
- cause: reversal inferred solely from anchor adjacency
- confidence: sure

## A real cubic loop is treated as having no segment
- where: packages/geom/src/constraints/pathConstraints.ts:131 (segmentBetween)
- scenario: Build M0 0 C0 10 10 10 0 0 Z. Decoding folds the end of the cubic into the first anchor and retains both handles. segmentBetween(path, 0, 0) returns null, so constrainPathsEdit drops an onPath binding to that visible loop on an otherwise unrelated edit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: all closed one-anchor subpaths treated as empty
- confidence: sure

## Writing a coincident closing curve can invalidate subsequent anchor indices
- where: packages/geom/src/constraints/pathConstraints.ts:63 (withAnchorPoints)
- scenario: For M0 0 C0 10 10 10 10 0 Z M20 0 L30 0, get the anchors with pathAnchorPoints and use withAnchorPoints to put both of the first subpath's anchors at (5, 0), translating their handles with them. Reading the emitted path folds the final cubic endpoint into the first anchor. The second subpath's first anchor is now index 1 instead of 2, so a stored constraint for anchor 2 silently picks the wrong end. Solving a coincident constraint can reach the same state when the emitted endpoints round together.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts, packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: anchor writeback can change decoded topology
- confidence: sure

## A perpendicular constraint on parallel edges is reported as a conflict
- where: packages/geom/src/constraints/residuals.ts:172 (angleRow)
- scenario: Solve a lone perpendicular constraint between [0, 1] and [2, 3] on points (0, 0), (10, 0), (0, 10), (10, 10). Every y derivative is zero, so the solve can only shrink the horizontal segments and cannot turn either. Collapse detection rejects the result, and conflictingConstraints reports the lone constraint as a conflict even though rotating either edge satisfies it.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: design
- cause: first-order angular solve stuck at a symmetric extremum
- confidence: sure

## A zero-length segment cannot open along a constrained vertical axis
- where: packages/geom/src/constraints/residuals.ts:143 (lengthOf)
- scenario: Start two anchors at (0, 0), fix the first, and ask for a vertical segment of length 10. The zero-length derivative directs the free anchor along x. All subsequent y derivatives remain zero and the solve can never reach (0, 10) or (0, -10).
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: design
- cause: fixed opening direction conflicts with the required axis
- confidence: sure

## A point initialized at a straight segment's end cannot slide to satisfy another constraint
- where: packages/geom/src/constraints/residuals.ts:89 (onPathRows)
- scenario: Hold anchor 0 at (20, 0). Bind it onPath to the handle-free segment from fixed anchors (0, 0) to (10, 0), and make it coincident with another fixed anchor at (5, 0). Its nearest parameter starts at 1. The cubic repeats its endpoint as a control point, so its derivative in t is exactly zero there and all solves keep t at 1. The solver cannot satisfy both constraints even though (5, 0) does.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: zero-speed parameterization at segment endpoint
- confidence: sure

## A long chain of coincident constraints overflows the collapse check
- where: packages/geom/src/constraints/check.ts:36 (joinedBy)
- scenario: Supply tens of thousands of already coincident anchors and constraints [0, 1], [1, 2], and so on, followed by horizontal [0, 1]. These require no solve steps. Collapse checking follows the entire parent chain recursively from anchor 0 before compressing any links, so the call can throw a stack overflow on an already satisfied drawing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive union lookup over unbalanced chains
- confidence: sure

## Path edits can repair constraints that were already broken in locally stored geometry
- where: packages/geom/src/constraints/pathsEdit.ts:157 (constrainPathsEdit)
- scenario: Make a path with origin (100000000, 100000000) and an edge from local (0, 0) to (10, 1). Edit the second endpoint's x only, with horizontal on that edge and its first endpoint fixed. Both stored y offsets are exact, but the pre-edit check derives roughly 12 units of rounding slack from their decoded y coordinates. It treats the one-unit error as previously satisfied and moves the edited endpoint's y, although the API says to skip previously broken constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: rounding allowance based on decoded coordinates instead of stored offsets
- confidence: sure

## Dragging one handle on a locally stored distant path can move the handle back
- where: packages/geom/src/constraints/pathsEdit.ts:81 (handlesMoved)
- scenario: Use a path with origin (100000000, 100000000) and a tangent anchor with local handle offsets (-10, 0) and (10, 0). Drag the out handle to offset (10, 1). This exact local change is inside the world-coordinate rounding allowance (roughly 48 units), so the edited handle is not held. Tangent correction moves both handles even though the in handle alone can give way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: moved-handle threshold ignores the path storage origin
- confidence: sure

## Making an exactly vertical edge horizontal collapses it and reports a conflict
- where: packages/geom/src/constraints/solve.ts:322 (settle)
- scenario: Apply a single horizontal constraint to (0, 0)–(0, 10). Its Jacobian moves only y, so both anchors land near the midpoint. The collapse check rejects the movement, but the solver returns those collapsed coordinates and conflictingConstraints reports the single horizontal constraint as a conflict. A rotated segment of nonzero length is feasible.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: collapse detected only after solving with no recovery direction
- confidence: sure

## A missing slot in a point array throws during constraint applicability checks
- where: packages/geom/src/constraints/points.ts:36 (constraintApplies)
- scenario: Fill only index 1 of a length-two ConstraintPoint array and ask whether coincident [0, 1] applies. The bounds check passes and finite(undefined) returns true, then the handle access on points[0] throws. unsatisfiedConstraints and solveConstraints consequently throw where they should report that the constraint's named anchor is missing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing anchor treated like an optional handle
- confidence: sure

## Anchor writeback silently ignores added or removed handles
- where: packages/geom/src/constraints/pathConstraints.ts:69 (withAnchorPoints)
- scenario: Read a cubic segment's anchors and call withAnchorPoints with the same anchor positions but without either handle in to, to make the segment straight. The function detects both differences, then keeps both existing handles because assignment requires both the old and new handle to be present. The original cubic remains. Conversely, adding handle coordinates in to for a straight segment leaves it straight.
- evidence: read
- severity: low
- fix:
- size: line
- cause: handle assignment gated on presence in both states
- confidence: sure

## Files read

packages/geom/src/constraints/check.ts
packages/geom/src/constraints/conflicts.ts
packages/geom/src/constraints/index.ts
packages/geom/src/constraints/pathConstraints.ts
packages/geom/src/constraints/pathsEdit.ts
packages/geom/src/constraints/points.ts
packages/geom/src/constraints/residuals.ts
packages/geom/src/constraints/solve.ts
packages/geom/src/constraints/sparse.ts
packages/geom/src/constraints/types.ts

<!-- done: 13 findings, files read: 10 -->
