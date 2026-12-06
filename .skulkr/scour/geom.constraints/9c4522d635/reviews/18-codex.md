## Float32 slack uses world coordinates for paths stored relative to an origin
- where: packages/geom/src/constraints/check.ts:125 (unsatisfiedConstraints)
- scenario: Give constrainPathEdit a path stored relative to origin (0,1000000) with horizontal constraint on endpoints at world y values 1000000 and 1000000.0625. The stored y offsets are 0 and 0.0625 and have negligible rounding at the 0.001 tolerance. The pre-edit check uses world magnitudes, adds about 0.119 of slack and treats the visibly sloped segment as previously horizontal.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: rounding measured in world coordinates instead of storage coordinates
- confidence: sure

## An on-path constraint is flagged as collapsed while its cubic still has extent
- where: packages/geom/src/constraints/check.ts:21 (segmentsOf)
- scenario: Use endpoints (0,0) and (10,0), their respective outgoing and incoming handles at (0,10) and (10,10), and an on-path anchor at (5,7.5). Fix the second endpoint to the first endpoint's position using a reference. The handles ride with their anchors and the resulting cubic still reaches (0,7.5). The solver can place the anchor on that cubic, but the collapse check rejects the result solely because the endpoint chord vanished.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint chord used as a measure of cubic extent
- confidence: sure

## Reversing a two-anchor closed contour can switch the curve an anchor follows
- where: packages/geom/src/constraints/pathsEdit.ts:164 (constrainPathsEdit)
- scenario: Constrain a third anchor to the upper arc of a two-anchor closed lens whose other arc runs below. Reverse the contour in a tracked edit. In the older two-anchor cycle each neighbor is both previous and next, so runsBackward marks neither endpoint reversed. Both directed pairs remain valid after reversal and segmentBetween chooses the remapped pair in its original direction, which now denotes the lower arc. The attachment should stay on the upper arc.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts
- size: function
- cause: directed edge identity depends on ambiguous reversal metadata
- confidence: sure

## A moved anchor can be reported as satisfying a skipped fixed constraint
- where: packages/geom/src/constraints/solve.ts:290 (judge)
- scenario: Solve points (0,0) and (10,0) with a skipped fixed constraint on anchor 0 and an active length 20 constraint on [0,1], omitting reference. Anchor 0 moves toward (-5,0). The fixed constraint defaults to its original position for solving, but the result reports no unsatisfied constraints because the checker receives no default reference. The skipped fixed constraint should appear in unsatisfied.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: solver's implicit fixed reference omitted during judging
- confidence: sure

## Exactly parallel edges cannot be made perpendicular by the solver
- where: packages/geom/src/constraints/residuals.ts:170 (angleRow)
- scenario: Solve one perpendicular constraint on two disjoint horizontal segments of equal length, such as opposite horizontal edges of a rectangle. Both y derivatives are zero, and the symmetric x derivatives shorten the edges equally. Every iteration preserves parallelism until the edges collapse, yielding a conflict even though rotating either nonzero edge by 90 degrees works. Conflict diagnosis can consequently blame the perpendicular constraint alone.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: angle residual has zero angular gradient at parallelism
- confidence: sure

## A one-anchor closed cubic has a segment that segmentBetween cannot find
- where: packages/geom/src/constraints/pathConstraints.ts:131 (segmentBetween)
- scenario: Parse M0 0 C20 30 -20 30 0 0 Z followed by another subpath that supplies an attached anchor. Decoding folds the cubic's endpoint into its start, retaining both handles on anchor 0. The closed cubic still runs from anchor 0 to itself. segmentBetween(path, 0, 0) returns null, and constrainPathsEdit drops a valid attachment to that cubic after an unrelated edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closed self-segment excluded by anchor-count guard
- confidence: sure

## Path writeback can fold away an anchor still named in the solve result
- where: packages/geom/src/constraints/pathConstraints.ts:48 (solvePathConstraints)
- scenario: Solve M0 0 L10 0 C10 5 0 5 0 10 Z with fixed constraints on anchors 0 and 2, using a reference that puts anchor 2 at (0,0). The solve reports three points and success. The returned path ends the cubic at its start before Z, so its decoder folds anchor 2 into anchor 0. The result's points and fixed-anchor indices then disagree with the returned path.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts, packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: writeback can change flat anchor topology without remapping
- confidence: sure

## withAnchorPoints silently drops handle additions and removals
- where: packages/geom/src/constraints/pathConstraints.ts:69 (withAnchorPoints)
- scenario: Pass the anchor points of M0 0 L10 0 as from and the same anchors with an outgoing handle at (0,10) on the first as to. The function detects the handle change and rewrites the path, but the segment stays a line. Removing an existing handle likewise leaves the old handle in place. The documented writeback should put the handles specified by to on the path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: handle assignments require both old and new handles
- confidence: sure

## An endpoint with no handle can trap an on-path solve with a movable far endpoint
- where: packages/geom/src/constraints/residuals.ts:88 (onPathRows)
- scenario: Fix the attached anchor at (0,10) and the first end of a handle-free segment at (0,0), leaving its other end free at (0,-10). The nearest parameter starts at zero. The cubic encoding gives zero derivatives both for the parameter and for the free endpoint at zero, so the solver never moves and declares failure. Moving the free endpoint to (0,20) would satisfy the attachment.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: endpoint-degenerate parameterization and no alternate starting parameter
- confidence: sure

## Edit success can describe the solver coordinates while the stored path violates the constraint
- where: packages/geom/src/constraints/pathsEdit.ts:188 (constrainPathsEdit)
- scenario: Use a path with explicit origin (0,1), anchors (1000000,0) and (1000010,10), and a horizontal constraint in the frame rotated by pi/4. Drag the first anchor up by about 0.03. The solver keeps it held and moves the second by about (-0.015,+0.015), satisfying the constraint in doubles. The writeback rounds the second x back to 1000010 while retaining nearly all of the y change. The returned path has a residual about 0.0106, yet the edit reports convergence with no unsatisfied constraints because it retains the pre-writeback verdict.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: status computed before path quantization
- confidence: sure

## A missing point inside the array throws during constraint validation
- where: packages/geom/src/constraints/points.ts:36 (constraintApplies)
- scenario: Start with three points and delete slot 1 before checking a constraint that names anchors 0 and 1. The length-based fit check passes, and finite(undefined) also passes because it supports missing handles. Reading points[1].inHandle throws. The constraint should be reported as inapplicable because an anchor it names is missing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: optional handle predicate also accepts a missing anchor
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

<!-- done: 11 findings, files read: 10 -->
