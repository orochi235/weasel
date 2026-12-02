## solveConstraints ignores its own `tolerance` when judging the result, so a looser tolerance always reports non-convergence
- where: packages/geom/src/constraints/solve.ts:262 (solveWith)
- scenario: `solveConstraints(points, cs, { tolerance: 0.01 })`. The LM loop stops once `maxAbs(r) <= 0.01`, say at a residual of 0.005. `converged` then requires `maxAbs(r) <= max(0.01, 1e-3)` (true) **and** every unsatisfied index skipped. But `unsatisfiedConstraints` is called without `tolerance`, so it judges at `CONSTRAINT_TOLERANCE` (1e-3) and lists the constraint at 0.005. The result is `converged: false` with that constraint in `unsatisfied`, though the solve met the tolerance it was given. Callers that loosen the tolerance for speed get every solve reported as failing, and `conflictingConstraints` (via `holds`) would read it as a conflict. The solve should pass `tolerance: Math.max(tolerance, CONSTRAINT_TOLERANCE)` to `unsatisfiedConstraints`, the same threshold `converged` uses on `r`.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: option not forwarded to the check
- confidence: sure

## Constraints solved far from the origin read as broken after the Float32 path round-trip, and the next edit then skips them for good
- where: packages/geom/src/constraints/pathsEdit.ts:162 (constrainPathsEdit, `broken`); packages/geom/src/constraints/check.ts:11 (CONSTRAINT_TOLERANCE)
- scenario: `PolygonPath` stores coordinates in a `Float32Array` (packages/geom/src/path.ts:6,30). The solve works in float64 and makes residuals about 1e-7, but `withAnchorPoints` writes the result back into Float32. Past |coord| ≈ 16384 the float32 ulp is about 0.002, so a `length`, `equalLength`, `parallel`, `perpendicular`, `tangent`, `onPath`, or rotated-frame `horizontal`/`vertical` constraint comes back with a residual near 1e-3 or above. At 1e5 that residual is about 0.008. On the next edit, `unsatisfiedConstraints(wasAll, all, …)` judges at the absolute 1e-3 tolerance and puts the constraint in `broken`. It goes into `skip`, so it is never enforced again and is always reported as `unsatisfied`, though it held when last solved. Axis-aligned horizontal/vertical survive only because equal values round alike. The tolerance should scale with the float32 precision of the coordinates involved, or the check should compare against the stored precision.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/check.ts, packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: absolute tolerance below float32 storage precision at large coordinates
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

<!-- done: 2 findings, files read: 10 -->
