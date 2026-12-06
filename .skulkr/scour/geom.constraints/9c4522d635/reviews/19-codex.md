## Long chains of coincident anchors can throw during collapse checking
- where: packages/geom/src/constraints/check.ts:36 (joinedBy)
- scenario: Pass 30,000 already coincident anchors with successive pairs [0,1], [1,2], and so on, followed by a horizontal constraint on [0,1]. The solve starts with zero residuals, then the collapse check recursively follows the entire parent chain from anchor 0 and exhausts the call stack. It should return the already satisfied geometry.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: recursive find with unranked unions
- confidence: sure

## Writing solver points back silently ignores added and removed handles
- where: packages/geom/src/constraints/pathConstraints.ts:69 (withAnchorPoints)
- scenario: Read a line with pathAnchorPoints, add an out handle at the first anchor and an in handle at the second in the replacement points, then call withAnchorPoints. The function detects both changes but returns line geometry. The inverse operation on a cubic also leaves its old handles in place. The public helper promises the geometry specified by the replacement points.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: both handle assignments require old and new handles
- confidence: sure

## The conflict filter can keep a member whose removal still leaves a conflict
- where: packages/geom/src/constraints/conflicts.ts:47 (conflictingConstraints)
- scenario: For a diagonal segment from (0,0) to (10,10), pass length 10, coincident, horizontal, and vertical on that segment, in that order. The filter keeps length because the other three permit intentional collapse, then removes coincident because the remaining three fail. The result contains length, horizontal, and vertical even though removing length still leaves horizontal and vertical in conflict under the solver's collapse rule.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: one-pass deletion assumes that removing constraints cannot introduce a failure
- confidence: sure

## A single-anchor cubic loop loses its onPath constraints on any edit
- where: packages/geom/src/constraints/pathConstraints.ts:131 (segmentBetween)
- scenario: Build `M0 0 C0 40 40 40 0 0 Z M15 30` and put anchor 1 on segment [0,0]. The cubic is a real segment and the separate anchor is at its midpoint. The decoder folds the cubic's closing endpoint into its first anchor and keeps both handles. Even a no-op constrainPathEdit then drops the constraint because segmentBetween rules out every one-anchor closure.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: anchor-count test conflates cubic self-loops with empty closures
- confidence: sure

## Path edit status can report convergence while returning stale anchor indices
- where: packages/geom/src/constraints/pathsEdit.ts:191 (constrainPathsEdit)
- scenario: Start with `M10 10 L20 20 C20 0 15 0 10.0005 10 Z M30 30`, coincident [0,2], and fixed anchor 3. Drag anchor 0 to (11,11). The pre-edit coincidence is within tolerance, so the solve moves anchor 2 to match the held anchor. Writeback rounds them to the exact same position, causing the closing cubic endpoint to fold into anchor 0 on decode. The result still reports convergence and returns constraints referring to the pre-writeback indices, where 2 now names the separate subpath and 3 no longer exists.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts
- size: design
- cause: writeback can fold anchors after the last remapping step
- confidence: sure

## An origin-relative path gets rounding slack based on its world position
- where: packages/geom/src/constraints/pathsEdit.ts:157 (constrainPathsEdit)
- scenario: Store a segment with local endpoints (0,0) and (1,10) and origin (1000000000,0). Add a vertical constraint and edit only the second endpoint's y. The before geometry is one full unit off vertical, but the world-coordinate slack exceeds 119 units and lets the previously broken constraint into the solve. The edit then moves the first endpoint's x, though rounding these local coordinates cannot account for the original error and pre-existing failures should be skipped.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts, packages/geom/src/constraints/pathConstraints.ts
- size: function
- cause: rounding bounds use decoded coordinates instead of stored coordinates
- confidence: sure

## A zero-length vertical segment cannot be opened vertically by the solver
- where: packages/geom/src/constraints/residuals.ts:143 (lengthOf)
- scenario: Start both endpoints at (0,0), fix the first, and require a vertical segment of length 10. At zero length the length gradient points along x, just like the vertical residual's gradient. Every subsequent iterate stays at y=0 because the gradients there still point along x. The solve reports failure although placing the second endpoint at (0,10) satisfies all three constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: design
- cause: fixed fallback gradient cannot escape an invariant axis
- confidence: sure

## A straight onPath segment can trap the solve at an endpoint
- where: packages/geom/src/constraints/residuals.ts:48 (segmentCubic)
- scenario: Fix the endpoints of a handle-free segment at (0,0) and (10,0), fix another anchor at (5,0), and require a free anchor starting at (-2,0) to be both coincident with that midpoint and on the segment. The nearest starting parameter is exactly 0. Modeling the line with duplicated endpoint controls gives a zero parameter derivative there, so every step keeps t=0. The free anchor gets pulled between (0,0) and (5,0) and the solve fails despite a solution at (5,0).
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: degenerate cubic parameterization of a straight segment
- confidence: sure

## solvePathConstraints reports success for a length the returned path does not hold
- where: packages/geom/src/constraints/pathConstraints.ts:49 (solvePathConstraints)
- scenario: Build a line between (100000,0) and (100010,0) with an explicit origin of (1,0), fix the first anchor, and request length 10.003. The double-precision solve converges, but the second endpoint rounds back to (100010,0) on writeback. The result still says converged with no unsatisfied rows, while checking the returned path at the default tolerance reports the length constraint.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: success and points describe the pre-encoding geometry
- confidence: sure

## A missing point inside the array throws during applicability checking
- where: packages/geom/src/constraints/points.ts:36 (constraintApplies)
- scenario: Put a point at index 1 of a newly allocated two-element ConstraintPoint array and check a fixed constraint on index 0. The index is within range, and finite(undefined) succeeds, so reading the missing point's inHandle throws. Applicability is documented to return false for an anchor that does not exist.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: optional-handle validator is also used to validate required points
- confidence: sure

## Parallel segments cannot turn perpendicular from an exactly parallel start
- where: packages/geom/src/constraints/residuals.ts:170 (angleRow)
- scenario: Pin a horizontal reference segment and the first endpoint of a second horizontal segment, and require the second segment to be perpendicular to the first. At every iterate with both segments horizontal, the dot-product residual only gives the free endpoint an x derivative. The solve shrinks the second segment toward a point and reports failure through the collapse check. A vertical second segment through its pinned endpoint would satisfy the constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: design
- cause: perpendicular residual has no turning derivative from a parallel start
- confidence: sure

## Link writeback can change which occurrence of a path an anchor refers to
- where: packages/geom/src/constraints/pathsEdit.ts:219 (constrainPathsEdit)
- scenario: With two two-anchor paths and a link whose paths are [0,1,0], pass coincident anchors [4,2]. Even with no edit and no renumbering, the returned link names [0,2]. Both numbers resolve to the same geometry today, but the returned link no longer preserves the anchor's position in the documented concatenated numbering.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reverse mapping always uses the first occurrence of an item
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

<!-- done: 12 findings, files read: 10 -->
