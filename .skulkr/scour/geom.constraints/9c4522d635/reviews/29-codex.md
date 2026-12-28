## A reverse-ordered onPath segment is checked against the wrong Bézier
- where: packages/geom/src/constraints/pathsCheck.ts:30 (fitsIn)
- scenario: Draw an open cubic from (0,0) to (100,0) with controls (0,100) and (100,100), and place another anchor at its midpoint (50,75). An onPath with the endpoints listed in reverse passes the topology check but evaluates the reverse start's out-handle and reverse end's in-handle. If those handles are absent, the checker reports a miss against the straight chord. It should check the same drawn cubic in either accepted order, as the link marker already does for a reversed stored segment in `packages/path-tools/src/constraints/constraintLinkMarks.test.ts`.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts, packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: topology acceptance and cubic evaluation use different endpoint order rules
- confidence: sure

## Replacing a constraint list with a missing-anchor constraint reports convergence
- where: packages/geom/src/constraints/pathsEdit.ts:283 (constrainPathsEdit)
- scenario: Replace the constraints of an unchanged two-anchor path with a fixed constraint at anchor 2. The item returns the new constraint in unsatisfied, but converged is true because the placeholder was removed during remapping. The replaces contract requires every new constraint to hold.
- evidence: read
- severity: medium
- size: function
- cause: final convergence omits replacement constraints removed before solving
- confidence: sure

## The path solver can satisfy an onPath constraint against a segment the path never draws
- where: packages/geom/src/constraints/pathConstraints.ts:47 (solvePathConstraints)
- scenario: Use a path with anchors 0 and 1 in one open subpath and anchor 2 in a separate move-only subpath. Put anchor 2 midway between 0 and 1 and constrain anchor 1 to the segment [0,2]. The solver can move anchor 1 onto that synthetic chord and report convergence, while unsatisfiedPathConstraints rejects the same constraint on the returned path because there is no segment from 0 to 2.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsCheck.ts
- size: function
- cause: the path solver discards topology before validating its constraints
- confidence: sure

## Equal-length constraints can stall on a straight line despite a reachable midpoint
- where: packages/geom/src/constraints/unfold.ts:41 (wrongWayRound)
- scenario: Fix anchors A=(0,0) and B=(100,0), leave C=(150,0) free, and require AC and BC to have equal length. The two unit derivatives at C cancel and the step is zero. Neither segment has collapsed, and equalLength has no restart case, so solveConstraints reports failure and conflictingConstraints can report the three constraints as a conflict. Moving C to (50,0) satisfies all three.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: the restart misses stationary equal-length residuals
- confidence: sure

## The edit solver treats a previously nonexistent segment as a previously satisfied constraint
- where: packages/geom/src/constraints/pathsEdit.ts:206 (constrainPathsEdit)
- scenario: Start with consecutive collinear anchors A, B, C and a separate anchor P sitting between A and C. A stored onPath from P to [A,C] is reported broken by unsatisfiedPathConstraints because B separates the endpoints. Delete B and move P in a tracked edit. The old-state check evaluates the imaginary A-to-C chord, counts the constraint as already satisfied, and enforces it by snapping P onto the new segment or bending the segment toward P. A constraint broken before the edit should be skipped unless replaced.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsCheck.ts
- size: function
- cause: historical constraint check omits path adjacency
- confidence: sure

## Tangent misses are measured in world units even with a reference-view projection
- where: packages/geom/src/constraints/residuals.ts:251 (writeResiduals)
- scenario: At (0,0), use an in-handle at (-10,0) and an out-handle at (10,0.0005), with a 10× projection for the tangent constraint. The world residual is about 0.0005 and passes the default 0.001 tolerance. In the specified reference view the residual is about 0.005 and should fail. Both solving and checking ignore the tangent's projection, although the options specify that everything except fixed is measured in that view.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: the tangent branch omits projection of handle offsets and their derivatives
- confidence: sure

## Files read

packages/geom/src/constraints/check.ts
packages/geom/src/constraints/conflicts.ts
packages/geom/src/constraints/groups.ts
packages/geom/src/constraints/index.ts
packages/geom/src/constraints/pathConstraints.ts
packages/geom/src/constraints/pathsCheck.ts
packages/geom/src/constraints/pathsEdit.ts
packages/geom/src/constraints/points.ts
packages/geom/src/constraints/projection.ts
packages/geom/src/constraints/remap.ts
packages/geom/src/constraints/residuals.ts
packages/geom/src/constraints/rounding.ts
packages/geom/src/constraints/solve.ts
packages/geom/src/constraints/sparse.ts
packages/geom/src/constraints/system.ts
packages/geom/src/constraints/types.ts
packages/geom/src/constraints/unfold.ts

<!-- done: 6 findings, files read: 17 -->
