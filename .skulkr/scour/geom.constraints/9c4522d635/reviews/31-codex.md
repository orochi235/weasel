## The stored-path checker accepts reversed segment indices but measures a different cubic
- where: packages/geom/src/constraints/pathsCheck.ts:30 (fitsIn)
- scenario: On an open cubic from (0,0) to (10,0) with handles at (0,10) and (10,10), constrain a separate anchor at (5,7.5) to the segment using its two indices in reverse order. The topology check accepts the pair, but the residual uses the end's outgoing handle and the start's incoming handle, both absent, and reports the anchor off the curve. The accepted pair should measure the drawn curve, including when classifying pre-edit constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: topology check and residual disagree on endpoint order
- confidence: sure

## Solving a path accepts an on-path constraint on a nonexistent edge
- where: packages/geom/src/constraints/pathConstraints.ts:48 (solvePathConstraints)
- scenario: Use a three-anchor open polyline through (0,0), (5,5), and (10,0), and constrain the middle anchor on segment [0,2]. The solve can bring the anchor onto the fictitious straight chord and report convergence, while unsatisfiedPathConstraints rejects the same constraint because there is no edge from 0 to 2. The path solver should report the missing edge without moving geometry to fit it.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsCheck.ts
- size: function
- cause: path topology discarded before applicability check
- confidence: sure

## A replacement constraint can be unsatisfied in a converged edit
- where: packages/geom/src/constraints/pathsEdit.ts:283 (constrainPathsEdit)
- scenario: Replace the constraint list of a two-anchor path with a saved three-anchor list containing a length on [1,2]. The missing anchor makes the replacement constraint come back in the item's unsatisfied list, but its placeholder was dropped before solving, so the edit reports converged. The replacement contract requires each new constraint to hold.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: line
- cause: convergence ignores unmappable replacement constraints
- confidence: sure

## Projected tangency is judged in world units
- where: packages/geom/src/constraints/residuals.ts:251 (writeResiduals)
- scenario: Check an anchor with opposite unit handles except for a 0.0005-unit sideways offset on one handle, through a view scaled 10× on both axes. The world residual is about 0.0005 and passes the default 0.001 tolerance. In the supplied view the same residual is about 0.005 and should fail. The projections option promises measurement in the supplied frame for every kind except fixed.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: tangent residual and collapse check bypass projections
- confidence: sure

## Repeated anchor slots inflate the storage allowance after derivatives cancel
- where: packages/geom/src/constraints/check.ts:176 (unsatisfiedConstraints)
- scenario: Compare an anchor from a GIS path stored near x = 10,000,000 with the same anchor through a second projected view translated one unit along x. A coincident link misses by exactly one unit regardless of rounding of the shared stored coordinate. With float32 checking, the two opposite derivatives each contribute to the allowance, which exceeds one unit, so the checker accepts the impossible link. The two slots read the same coordinate and its error cancels.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: absolute derivatives accumulated before merging coordinate contributions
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

<!-- done: 5 findings, files read: 17 -->
