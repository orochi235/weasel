## `solveConstraints` reads a one-shot `skip` iterable up to four times, so a generator's skips vanish after the first read
- where: packages/geom/src/constraints/solve.ts:228 (solveConstraints), :190 (buildSystem), :267 (solveWith)
- scenario: a caller passes `skip` as a generator or other one-shot iterator (the option is typed `Iterable<number>`, and `held` / `heldHandles` beside it are materialized for this reason) together with `held`. Pass 1's `buildSystem` drains it; `solveWith`'s `skipped` set is then empty, so a skipped constraint that does not hold makes `converged` false and gets counted by `collapsedBy`. Pass 2's `buildSystem` sees no skips either, so the constraint the caller excluded gets solved and pulls the others out of true. It should be read once, like `held`.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: iterable option not materialized
- confidence: sure

## `tolerance` above `CONSTRAINT_TOLERANCE` is treated two ways: the convergence test accepts it, the unsatisfied check ignores it
- where: packages/geom/src/constraints/solve.ts:268 (solveWith)
- scenario: `solveConstraints(points, cs, { tolerance: 0.01 })`. The loop stops once every residual is ≤ 0.01, e.g. at 0.005, and `maxAbs(r) <= Math.max(tolerance, CONSTRAINT_TOLERANCE)` passes. But `unsatisfiedConstraints` runs at its default 1e-3, so that constraint is listed as unsatisfied and `converged` comes back false for a solve that met the tolerance it was given. Either the max() has no effect or the check should take `tolerance: Math.max(tolerance, CONSTRAINT_TOLERANCE)`.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: tolerance not forwarded to check
- confidence: sure

## A solved `length`/rotated-frame constraint on a large path can read as broken on the next edit, because Float32 storage rounds past `CONSTRAINT_TOLERANCE`
- where: packages/geom/src/constraints/pathsEdit.ts:150 (constrainPathsEdit, `broken`), packages/geom/src/constraints/check.ts:11
- scenario: a path whose local coordinates (measured from its `origin`) pass about 16384 units has a float32 ulp of about 0.002. The solve satisfies a `length` or `equalLength` constraint (or `horizontal` in a turned `axisAngle`) in doubles, and `withAnchorPoints` writes it back into `coords: Float32Array`. Each end rounds independently, so the residual reread from the stored path can be about 0.001–0.002, above the 1e-3 tolerance. On the next `constrainPathEdit`, `unsatisfiedConstraints(wasAll, …)` lists the constraint as broken before the edit, so it is skipped and stops being maintained. The tolerance should scale with the coordinate magnitude, or at least the float32 ulp of the anchors it reads.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/check.ts, packages/geom/src/constraints/solve.ts
- size: function
- cause: absolute tolerance below float32 storage precision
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

<!-- done: 3 findings, files read: 10 -->
