# geom.constraints — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered constraint validation, conflict grouping, anchor remapping, path edits, residuals, and the sparse solver.

## Path constraint results can report convergence before storage rounds the solved coordinates

Medium severity. Confirmed by source inspection in `packages/geom/src/constraints/pathConstraints.ts` at `solvePathConstraints` and `packages/geom/src/constraints/pathsEdit.ts` at `constrainPathsEdit`. Both entry points use the solver's convergence and residuals from double-precision points and then write the points into the path's float32 coordinates. Neither rechecks the stored path. For a path spanning large distances, the spacing between representable coordinates can exceed the constraint tolerance even with a local origin. The returned path can therefore violate a constraint reported as satisfied. Judge the stored geometry with the intended float32 tolerance before returning status.
