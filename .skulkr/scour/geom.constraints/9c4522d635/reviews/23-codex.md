## A repeated path in a link always uses its first projection
- where: packages/geom/src/constraints/pathsEdit.ts:159 (projectionsOf)
- scenario: Use a coincidence link with paths [0, 0], anchors [0, 3] on a two-anchor path, and an identity and a translated projection. Both anchors are evaluated in the first frame, so distinct local points that coincide in the shared frame are marked broken and skipped. The mapping back to link-local indices already supports repeated paths.
- evidence: read
- severity: medium
- size: function
- cause: projection lookup discards the occurrence in link.paths
- confidence: sure

## The relaxed solve moves still anchors before exhausting held-anchor motion
- where: packages/geom/src/constraints/solve.ts:103 (solveConstraints)
- scenario: Solve a coincidence between a held anchor at (0, 0) and a still anchor at (100, 0). The firm solve cannot move either. The relaxed solve moves both in the 1000:1 mobility ratio, displacing the still anchor by about 0.1 units even though moving the held anchor alone suffices. The documented still tier gives way only when held anchors cannot satisfy the constraint.
- evidence: read
- severity: medium
- size: function
- cause: held and still tiers relax together
- confidence: sure

## Perpendicular equal-size edges can stall when both lengths are constrained
- where: packages/geom/src/constraints/solve.ts:138 (solveWith)
- scenario: Start with segments (0, 0) to (10, 0) and (0, 20) to (10, 20). Request perpendicularity and length 10 on each. Every y derivative is zero, so the solve preserves the y coordinates and only shrinks the edges. The length residuals oppose that shrinkage and the solve stalls at nonzero lengths, so the turn retry never runs. Rotating either edge while preserving length satisfies all three constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/unfold.ts
- size: function
- cause: symmetry-breaking retry requires near-total collapse
- confidence: sure

## An all-null projection list disables intentional coincidence collapse
- where: packages/geom/src/constraints/check.ts:59 (collapsedBy)
- scenario: On one path, apply a coincidence and a horizontal constraint between two initially separated anchors using solveConstraints. Give the coincidence an empty projection map, as constrainPathsEdit builds for a link with projections [null]. The solver joins the anchors as requested, but collapse detection tags the horizontal constraint as failing. Omitting the projection map produces the same residuals and correctly exempts the joined pair.
- evidence: read
- severity: medium
- size: line
- cause: empty projection map treated as a projected coincidence
- confidence: sure

## Files read

packages/geom/src/constraints/check.ts
packages/geom/src/constraints/conflicts.ts
packages/geom/src/constraints/groups.ts
packages/geom/src/constraints/index.ts
packages/geom/src/constraints/pathConstraints.ts
packages/geom/src/constraints/pathsEdit.ts
packages/geom/src/constraints/points.ts
packages/geom/src/constraints/residuals.ts
packages/geom/src/constraints/solve.ts
packages/geom/src/constraints/sparse.ts
packages/geom/src/constraints/system.ts
packages/geom/src/constraints/types.ts
packages/geom/src/constraints/unfold.ts

<!-- done: 4 findings, files read: 13 -->
