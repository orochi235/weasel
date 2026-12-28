## Reversed endpoint order checks the wrong cubic on an open curve
- where: packages/geom/src/constraints/pathsCheck.ts:56 (unsatisfiedPathConstraints)
- scenario: A cubic runs from anchor 0 at (0,0) to anchor 1 at (10,0), with controls (0,10) and (10,10). Anchor 2 at (5,7.5) lies on it. The path checker accepts [1,0] as naming the same segment but measures the line between the endpoints if the opposite handles are absent. The edit remapper normalizes the same pair to [0,1], so an unchanged constraint can go from failing to holding on unchanged geometry.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: adjacency is checked without orienting the residual or its projection slots
- confidence: sure

## The path solver treats a nonexistent segment as a curve
- where: packages/geom/src/constraints/pathConstraints.ts:48 (solvePathConstraints)
- scenario: Pass a path with anchors at (0,0), (5,5), (10,0) and an additional anchor at (5,0), with an onPath constraint tying that last anchor to [0,2]. The solver reports convergence against a synthetic straight cubic even though the path goes through anchor 1 and has no 0-to-2 segment. The stored-path checker flags the same constraint.
- evidence: read
- severity: medium
- size: function
- cause: delegates to the point solver without checking path adjacency
- confidence: sure

## A replacement list can fail while its edit reports convergence
- where: packages/geom/src/constraints/pathsEdit.ts:283 (constrainPathsEdit)
- scenario: Replace a two-anchor path's constraint list with a fixed constraint at index 2, for example by applying a list authored for its previous three-anchor version. The result retains this constraint and lists it as unsatisfied, but returns converged true because the misfit was dropped before solving. The replacement-list contract requires every replacement constraint to hold.
- evidence: read
- severity: medium
- size: line
- cause: convergence ignores rejected replacement constraints
- confidence: sure

## Tangency ignores the frame supplied for the constraint
- where: packages/geom/src/constraints/residuals.ts:251 (writeResiduals)
- scenario: Check handle offsets (-10,-10) and (10,10.01) through a frame with x scale 20 and y scale 1. The tangent residual is about 0.0005 in that frame, below tolerance, but the checker returns the world residual of about 0.0071 and marks the constraint failing. The projection option promises to measure tangency in the supplied frame.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: tangent bypasses the projection and its derivative
- confidence: sure

## A flattened reference frame writes NaN into a held anchor
- where: packages/geom/src/constraints/system.ts:210 (startOnPaths)
- scenario: Constrain a held anchor at (5,3) to a straight segment from (0,0) to (10,0), comparing all three anchors through a projection with scale (1,0) and zero offset to constrain their x positions only. The anchor already satisfies the constraint in the projected view. Pre-sliding divides its zero y residual by the zero y scale and replaces its valid y coordinate with NaN.
- evidence: read
- severity: low
- size: line
- cause: pre-sliding assumes each projection axis is invertible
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
