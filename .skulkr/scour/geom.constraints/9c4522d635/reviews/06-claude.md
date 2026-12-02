## A `tolerance` above CONSTRAINT_TOLERANCE stops the solve where the final check still calls it unconverged
- where: packages/geom/src/constraints/solve.ts:262 (solveWith)
- scenario: `solveConstraints(points, cs, { tolerance: 0.01 })`. The loop stops once every residual is ≤ 0.01, say at 0.005, and `maxAbs(r) <= Math.max(tolerance, CONSTRAINT_TOLERANCE)` passes. But `unsatisfiedConstraints(out, …)` gets no `tolerance`, so it checks at the default 1e-3, lists the constraint, and `converged` comes back false with that constraint in `unsatisfied`. The caller's tolerance is honored on one path and dropped on the other. It should pass `tolerance: Math.max(tolerance, CONSTRAINT_TOLERANCE)`, so both checks answer the same.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: option not forwarded to the final check
- confidence: sure

## `skip` is read up to four times, so a one-shot iterable silently un-skips constraints
- where: packages/geom/src/constraints/solve.ts:219 (solveConstraints), :198 (buildSystem), :260 (solveWith)
- scenario: `skip` is typed `Iterable<number>`. `solveConstraints` turns `held` and `heldHandles` into arrays before the two passes, but not `skip`. With a generator or `someSet.values()`, the first `buildSystem` uses it up. After that, `solveWith`'s `skipped` set is empty, so a skipped constraint that doesn't hold makes `converged` false. A second pass (with `held` given) also solves the constraints that were meant to be skipped and lets them pull the others. It should turn `skip` into an array alongside `held`.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: Iterable option not materialized
- confidence: sure

## Constraints solved far from the origin stop holding once written back to the path's Float32 coordinates, and later edits then skip them as broken
- where: packages/geom/src/constraints/check.ts:11 (CONSTRAINT_TOLERANCE); packages/geom/src/constraints/pathConstraints.ts:59 (withAnchorPoints); packages/geom/src/constraints/pathsEdit.ts:152 (constrainPathsEdit, `broken`)
- scenario: `PolygonPath.coords` is a `Float32Array` (packages/geom/src/path.ts:30). From |coord| ≈ 16384 up, the float32 spacing is 0.00195, more than CONSTRAINT_TOLERANCE (1e-3). Take a `length` 100 constraint on a segment near x = 20000. The solve meets it to 1e-7 in Float64 and reports `converged: true, unsatisfied: []`. `withAnchorPoints` then writes the solved points into the float32 path, rounding each end separately, which leaves the length off by up to about 2e-3. On the next `constrainPathEdit`, `unsatisfiedConstraints(wasAll, …)` lists it in `broken`, so it is skipped and reported unsatisfied from then on, though the user never broke it. Between about 8192 and 16384 it happens now and then. Two fixes would work: scale the tolerance to the stored precision at the coordinates' magnitude, or check the result after rounding to float32.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts, packages/geom/src/constraints/solve.ts, packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: absolute tolerance below float32 resolution of stored coords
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
