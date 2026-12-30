## Tracked edits drop constraints on an implicit SVG subpath start
- where: packages/geom/src/constraints/pathConstraints.ts:116 (anchorsBefore)
- scenario: A PolygonPath with the valid SVG stream `M0 0 L0 10 Z L100 0` decodes the implicit start after Z as anchor 2. Constrain [2,3] to be horizontal, then use a tracked edit to drag anchor 3 up. The implicit start has no stored source point of its own, and anchorOrigins marks its materialized point as made or assigns neighboring provenance. anchorsBefore cannot map it back to anchor 2, so the constraint disappears instead of preserving the horizontal segment.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts, packages/geom/src/paths/anchorSources.ts
- size: design
- cause: anchor identity inferred solely from stored point provenance
- confidence: sure

## Old rounding slack excuses a newly introduced tilt near the origin
- where: packages/geom/src/constraints/rounding.ts:77 (storedRounding)
- scenario: Use a horizontal line from (0,1000000) to (10,1000000) stored from (0,0), and a locked edit leaving it at (0,0) to (10,0.05). The path started exactly level and the two ends have different translations. The difference of 0.05 passes together's old-coordinate slack of about 0.238, so the old residual gets about 0.119 of rounding allowance even though it was zero. constrainPathsEdit returns converged and leaves the new tilt. Checking the resulting stored path independently flags the horizontal constraint.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: inferred common translation carries an unused historical error budget
- confidence: sure

## Conflict detection rejects overlapping length tolerances
- where: packages/geom/src/constraints/system.ts:292 (iterate)
- scenario: Give a 100-unit segment three length constraints for the same ends, targeting 100, 100, and 100.0018. A length of 100.0009 passes the public 0.001 tolerance for all three. The sum-of-squares objective instead settles at 100.0006, where the last residual is 0.0012. Restarts optimize the same objective. Deleting any single constraint produces a least-squares result that passes, so conflictingConstraints reports all three as a minimal conflict even though they can all hold.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts, packages/geom/src/constraints/conflicts.ts
- size: design
- cause: least-squares optimum treated as a tolerance feasibility test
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

<!-- done: 3 findings, files read: 19 -->
