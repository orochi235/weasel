## A satisfiable perpendicular constraint fails on two exactly parallel chords
- where: packages/geom/src/constraints/residuals.ts:153 (angleRow)
- scenario: Apply a perpendicular constraint to two horizontal 10-unit segments at different heights with all four endpoints free. The y derivatives are zero at every iterate, so the solver only shrinks the chords and the collapse check reports a conflict. Rotating either segment satisfies the constraint without collapsing it.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: The residual has no rotational gradient at exact alignment, and the solver never tries a direction outside that gradient.
- confidence: sure

## A zero-length vertical chord cannot open to a positive length
- where: packages/geom/src/constraints/residuals.ts:137 (lengthOf)
- scenario: With both endpoints at (0, 0), require a vertical segment of length 10. The length row seeds a purely horizontal move, and the vertical row only reads x. Every iterate remains on y=0 and the solve fails, although endpoints at (0, -5) and (0, 5) satisfy both constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: Fixed x-axis fallback at zero length without a restart in a feasible direction.
- confidence: sure

## Collapsing the closing edge of a curved subpath silently deletes an anchor from the result
- where: packages/geom/src/constraints/pathConstraints.ts:56 (withAnchorPoints)
- scenario: Solve coincident [0, 1] on a closed subpath M0,0 C0,10 10,10 10,0 Z with anchor 0 fixed at (0, 0). The solve can leave an exact coincidence, for example with a fixed reference also placing anchor 1 at (0, 0). The written path ends its cubic at the first anchor and the next decode folds anchor 1 into anchor 0. The returned path then has fewer anchors than the solve result, and constrainPathsEdit can return constraint indices that no longer exist.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts, packages/geom/src/paths/anchors.ts
- size: design
- cause: Writeback assumes anchor numbers survive re-encoding even when the decoder folds a newly coincident closing endpoint.
- confidence: sure

## A closed one-anchor cubic loop cannot retain an onPath constraint
- where: packages/geom/src/constraints/pathConstraints.ts:126 (segmentBetween)
- scenario: In M0,0 C10,10 -10,10 0,0 Z M0,7.5, constrain the second subpath's anchor to segment [0, 0] of the first. The loop has one decoded anchor and two handles and the constraint holds at the cubic midpoint. Even a no-op constrainPathEdit drops it because segmentBetween rejects all closing segments with one anchor.
- evidence: read
- severity: medium
- size: line
- cause: The closing-segment check treats one-anchor cubic loops like move-and-close subpaths.
- confidence: sure

## Long coincidence chains can overflow the stack during collapse checks
- where: packages/geom/src/constraints/check.ts:31 (joinedBy)
- scenario: Supply a long chain of coincident constraints [0, 1], [1, 2], and so on, followed by a horizontal constraint on the first and last anchors, with all points already coincident. The unions form a deep parent chain and the first lookup from anchor 0 recurses through the entire chain. With enough anchors a solve that needs no iterations throws a stack overflow.
- evidence: read
- severity: low
- size: function
- cause: Recursive union-find lookup over an unbalanced parent chain.
- confidence: sure

## Conflict filtering can return a set containing an unnecessary constraint
- where: packages/geom/src/constraints/conflicts.ts:46 (conflictingConstraints)
- scenario: On endpoints (0, 0) and (10, 10), list positive length 10, coincident, horizontal, and vertical in that order on the same pair. Removing length first lets the other three hold by intentional coincidence, so the filter keeps length. It then removes coincidence because length plus both axes still fails. It keeps both axes because length can hold with either axis alone. The returned length, horizontal, and vertical set is reducible because horizontal and vertical already conflict by the solver's collapse rule.
- evidence: read
- severity: medium
- size: function
- cause: The one-pass deletion filter assumes removing a constraint cannot create a conflict, but coincidence can exempt collapse.
- confidence: sure

## A conflict in one group releases held anchors in independent groups
- where: packages/geom/src/constraints/solve.ts:214 (solveConstraints)
- scenario: Solve horizontal [0, 1] and horizontal [2, 3] on two disjoint slanted segments, with held anchors [0, 1, 2]. The first group requires relaxing held anchors. The fallback also gives anchor 2 positive mobility, so it drifts even though anchor 3 alone can satisfy the second group.
- evidence: read
- severity: medium
- size: function
- cause: Held mobility is relaxed for the entire system after any group fails the strict pass.
- confidence: sure

## A fixed follower cannot pull a straight segment past its nearest endpoint
- where: packages/geom/src/constraints/solve.ts:308 (settle)
- scenario: Keep a follower at (-5, 0) and the start of a straight segment at (0, 0) fixed, leaving its end at (10, 0) free. The onPath parameter starts at 0. There the Jacobian has no derivative for the far endpoint or the parameter, so the solve reports failure without moving the endpoint. An end at (-10, 0) puts the follower on the segment.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/residuals.ts
- size: function
- cause: Endpoint initialization on the cubic representation of a straight segment can leave no first-order direction in which to reduce the residual.
- confidence: sure

## A path origin can make visibly broken constraints pass the pre-edit check
- where: packages/geom/src/constraints/pathsEdit.ts:157 (constrainPathsEdit)
- scenario: A path stored relative to origin (0, 1000000000) has local anchors (0, 0) and (10, 10) and a horizontal constraint. The edit code checks expanded y values near 1e9 as if they were stored in float32, giving the residual about 119 units of slack. It treats the 10-unit slope as pre-existing satisfaction and moves anchors to enforce it even on a no-op edit, where an already broken constraint should stay out of the solve.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: design
- cause: Rounding slack uses expanded coordinates instead of each path's stored origin-relative coordinates.
- confidence: sure

## Collapse diagnostics reject a live cubic when only its chord collapses
- where: packages/geom/src/constraints/check.ts:21 (segmentsOf)
- scenario: Start a cubic at (0, 0) and end it at (10, 0), with controls (10, 10) and (0, 10). Use a fixed reference to move the end to (0, 0) while leaving the start fixed. Its translated second control is (-10, 10), so the curve still passes through (0, 7.5) at t=0.5. An onPath follower at that point holds, but collapsedBy marks it failed because the endpoints now coincide and there is no explicit coincident or zero-length constraint.
- evidence: read
- severity: medium
- size: function
- cause: The collapse diagnostic measures the chord even for a constraint that reads the entire cubic.
- confidence: sure

## Solve success can describe double-precision points that were lost in path writeback
- where: packages/geom/src/constraints/pathConstraints.ts:49 (solvePathConstraints)
- scenario: Use a path with explicit origin (0, 0) and a straight segment from (16777216, 0) to (16777220, 0). Fix the first anchor and require length 0.5. The double-precision solve reports convergence at x=16777216.5 for the second anchor. Writeback stores this as float32 relative to the preserved origin and rounds it to x=16777216, leaving a zero-length segment in a result advertised as solved.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: Both path wrappers report the pre-serialization solver status without checking the serialized path.
- confidence: sure

## An origin-relative handle drag can be mistaken for storage rounding
- where: packages/geom/src/constraints/pathsEdit.ts:78 (handlesMoved)
- scenario: Use a smooth anchor at (0, 1000000000) with horizontal handles ten units away, on a path stored relative to an origin at that anchor. Edit just the outgoing handle to increase its y by 10. The translation comparison allows roughly 477 units of y error because it uses expanded coordinates. The tangent solve can therefore turn the dragged handle back along with the untouched handle, even though turning only the untouched one can keep the drag intact.
- evidence: read
- severity: medium
- size: function
- cause: Handle movement uses a rounding allowance derived from coordinates after adding the path origin.
- confidence: sure

## Writing anchor points silently ignores added and removed handles
- where: packages/geom/src/constraints/pathConstraints.ts:69 (withAnchorPoints)
- scenario: Read a straight two-anchor path with pathAnchorPoints, add an outHandle to the first point in a copy, and call withAnchorPoints with the old and new arrays. It detects a move and rebuilds the path, but the assignment requires the old anchor to already have a handle, so the result is still straight. The inverse edit also leaves a removed handle in place.
- evidence: read
- severity: medium
- size: line
- cause: Handle assignments require both the old and new handle to be present.
- confidence: sure

## Already-satisfied constraints sharing a movable anchor can exhaust memory
- where: packages/geom/src/constraints/sparse.ts:66 (NormalSystem constructor)
- scenario: Check or solve a large hub-and-spoke sketch with 10,000 already-horizontal segments sharing one movable anchor. Each row is linked to every other row through that anchor. Before the solver checks the zero residuals, it allocates a dense envelope and about 100 million product records across the two shared coordinate columns, with six staging arrays and six typed arrays. This can exhaust the heap on a sketch that requires no solver step.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: design
- cause: Shared-coordinate products are eagerly materialized for every row pair before testing whether a step is needed.
- confidence: likely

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

<!-- done: 14 findings, files read: 10 -->
