## The stored-path checker counts one anchor's rounding twice when a link reads it through two views
- where: packages/geom/src/constraints/pathsCheck.ts:43 (unsatisfiedPathConstraints)
- scenario: A link lists one path twice and compares the same anchor in two views with unit scale and a 0.05 difference in y offset. At stored y = 1,000,000 with origin y = 0, the link marker's `linkHolds` call gives the coincident check two independently rounded coordinates and accepts the 0.05 miss. The joint edit maps both slots to one coordinate, correctly cancels its rounding contribution, and marks the very same link unsatisfied. The offset difference survives every possible rounding of that one coordinate.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts
- size: design
- cause: repeated path occurrences lose shared storage identity before residual checking
- confidence: sure

## The solver accepts an edit that collapses a previously smooth tangent handle
- where: packages/geom/src/constraints/pathsEdit.ts:231 (constrainPathsEdit)
- scenario: Start with a smooth cubic join whose two control handles extend in opposite directions. Alt-drag one handle exactly onto its anchor using the handle edit in `packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts`. The stored cubic still supplies both handles, so the tangent applies. Its residual becomes zero, and the collapse check compares the solve output to the already collapsed post-drag input. The edit returns converged with an undefined handle direction even though the previously held tangent is supposed to keep its handles pointing apart.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts, packages/geom/src/constraints/solve.ts
- size: design
- cause: collapse detection uses the post-edit geometry as its baseline
- confidence: sure

## A tangent in a flattened view can fail even though reversing a free handle solves it
- where: packages/geom/src/constraints/unfold.ts:145 (displacedStart)
- scenario: Solve a tangent at a fixed anchor with both handles initially at world offset (10, 5), read through a projection with scales (1, 0). The anchor stay is valid and both handle offsets are free. Flipping either handle's x offset to -10 satisfies the tangent. On the positive x branch the residual is proportional to the geometric mean of the two positive lengths. With equal handles the damped step takes them equally toward zero and never flips either sign, so the collapse check rejects the result. The segment-turn restart has no segment and the displacement restart has neither a free anchor nor a path parameter. It makes no attempt to move either free handle.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/residuals.ts
- size: function
- cause: fresh starts omit movable handle offsets
- confidence: sure

## A held anchor can move onto its segment with zero iterations reported
- where: packages/geom/src/constraints/system.ts:286 (settle)
- scenario: Solve an `onPath` binding for a held anchor dragged to (5, 4) above a locked line from (0, 0) to (10, 0). The preliminary sliding solve iterates to move the anchor to (5, 0). The main system then starts within its stopping tolerance and reports zero iterations, so the result undercounts the work needed for an ordinary constrained drag.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: settling discards the preliminary iteration count
- confidence: sure

## Files read
packages/geom/src/constraints/check.ts
packages/geom/src/constraints/conflicts.ts
packages/geom/src/constraints/groups.ts
packages/geom/src/constraints/index.ts
packages/geom/src/constraints/meetings.ts
packages/geom/src/constraints/orient.ts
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

<!-- done: 4 findings, files read: 19 -->
