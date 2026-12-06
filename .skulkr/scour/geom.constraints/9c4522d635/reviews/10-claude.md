# Findings: geom.constraints

## A solve judged in float64 is written to a Float32 path, so constraints reported holding fail once read back far from the origin
- where: packages/geom/src/constraints/pathConstraints.ts:62 (withAnchorPoints); packages/geom/src/constraints/pathsEdit.ts:150 (constrainPathsEdit)
- scenario: `PolygonPath.coords` is a `Float32Array` (packages/geom/src/path.ts:6,30). `solveConstraints` works and judges `unsatisfied`/`converged` on float64 points at `CONSTRAINT_TOLERANCE` = 1e-3, then `withAnchorPoints` writes them through `editAnchorSet` into float32. At |coord| ≥ 16384 the float32 spacing is ≈0.002 (≈0.004 past 32768), so each end of a segment can move up to half that on write. A `length` (or `equalLength`, `perpendicular`, `parallel`, or `horizontal`/`vertical` in a turned `axisAngle` frame) constraint on a path drawn around x ≈ 20000 is reported satisfied, `converged: true`, but the written path misses it by up to ~0.002–0.004. On the next edit, `constrainPathsEdit` computes `broken` from that `before` path, finds the constraint past 1e-3, and puts it in `skip`, so from then on the solve never enforces it again and reports it unsatisfied. Expected: the result is judged on what is actually written, or the tolerance accounts for the storage precision at the path's magnitude.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts, packages/geom/src/constraints/check.ts
- size: function
- cause: tolerance absolute, below float32 precision of stored coords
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

<!-- done: 1 findings, files read: 10 -->
