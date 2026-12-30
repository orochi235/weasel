## Tracked edits drop constraints on an untouched implicit subpath start
- where: packages/geom/src/constraints/pathConstraints.ts:117 (anchorsBefore)
- scenario: Use the command stream M0 0 L0 10 Z L100 0 from anchorOrigins.test.ts. The implicit start of the second subpath is anchor 2. Give it a fixed constraint, translate only anchor 3 through editAnchorSetTracked, and pass the returned origins to constrainPathEdit. Writing gives the retained start an explicit moveTo with provenance from the preceding subpath's moveTo, marked made, or matches it by location to that preceding anchor. Neither route identifies old anchor 2, which anchorsBefore excludes from its lookup. The result silently drops the fixed constraint on the untouched anchor.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts, packages/geom/src/paths/anchorSources.ts
- size: design
- cause: point provenance cannot identify an anchor without its own stored point
- confidence: sure

## The rounding check underestimates length rounding when both ends store to one point
- where: packages/geom/src/constraints/residuals.ts:197 (lengthOf)
- scenario: With explicit storage origin (0,0), take two ends with x = 65536.0078125 ± 0.0035 and y = 0, exactly 0.007 apart. Both x coordinates round to 65536.0078125. unsatisfiedPathConstraints on the resulting line reports length 0.007 failing even though this is precisely the geometry that storing the exact solution produces. The zero-length derivative points diagonally, discounting the available x rounding by sqrt(2), so the checker allows about 0.005524 of rounding plus 0.001 of tolerance.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/check.ts, packages/geom/src/constraints/rounding.ts
- size: function
- cause: a solver escape direction is used as a rounding bound at a nondifferentiable length
- confidence: sure

## Sliding a held anchor discards its drag position even when the segment could move to it
- where: packages/geom/src/constraints/system.ts:247 (startOnPaths)
- scenario: Hold A at (12,5), put it on the segment from B=(0,0) to C=(10,0), and require A to stay horizontal with fixed D=(20,5). B and C are free, so the segment can go to the held position. The sliding prepass only sees onPath and clamps A to C=(10,0). The first solve cannot restore A.y while A is held. The fallback runs the same prepass, then restores A.y and moves the segment toward A. With A and C aligned at x=10 and the parameter at the endpoint, the remaining residuals act vertically, so A's x=12 is lost even though holding A there is feasible.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: projected positions are committed before checking the other constraints and reused on the fallback
- confidence: sure

## Conflict diagnosis cannot preserve the stored-path rounding rule
- where: packages/geom/src/constraints/conflicts.ts:41 (conflictingConstraints)
- scenario: Use the pinned length example in pathsEdit.test.ts, with fixed endpoints at stored x=40000 and x approximately 40003.1 and a length of 3.1. Add a genuinely broken constraint on a separate subpath so path-tools conflictsIn runs the conflict filter. The path checker accepts the pinned length within its storage rounding. The conflict filter solves its subset against the raw point tolerance and identifies the length and its fixed endpoints as a separate conflict. Its options cannot describe the path's float32 storage and origin.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/pathConstraints.ts
- size: function
- cause: the conflict filter lacks the path checker's storage precision options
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
