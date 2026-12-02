## `withAnchorPoints` treats float round-off in the handle round trip as a move, so an untouched path comes back as a new object
- where: packages/geom/src/constraints/pathConstraints.ts:27 (`moved` / `samePoint`, used by `withAnchorPoints`)
- scenario: `pack` stores each handle as the offset `h - p`, and `unpack` rebuilds it as `p + (h - p)`. Outside Sterbenz's range (for example, an anchor at x = 100.1 with a handle at x = 0.3) that sum does not round back to `h` exactly. `moved` compares with `===`, so an anchor the solve never touched counts as moved: `withAnchorPoints` rebuilds the path and writes the handle back one ulp off, where it should return `path` itself ("`path` itself when none moved"). `handlesMoved` in pathsEdit.ts:76-79 tolerates exactly this rounding, with the comment "can round their offsets". So the same question gets two answers. The visible effect is in `path-tools/src/constraints/constraintLinks.ts:211`, which keeps a linked node only when `item.path !== items[k].after`. An untouched linked path with curves therefore shows up as a changed node, and the commit and history entry rewrite it.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts
- size: function
- cause: exact equality on values that went through an offset round trip
- confidence: likely

## `skip` is iterated more than once, so a one-shot iterable is dropped on the second pass
- where: packages/geom/src/constraints/solve.ts:227 (`solveConstraints`); read again at solve.ts:198 (`buildSystem`) and solve.ts:268 (`solveWith`)
- scenario: `SolveConstraintsOptions.skip` is typed `Iterable<number>`. `solveConstraints` turns `held` and `heldHandles` into arrays so they survive both passes, but passes `skip` through as given. Each `solveWith` iterates `skip` twice, and when anything is held there are two `solveWith` calls. Pass a generator or `set.values()`: the first `buildSystem` uses it up, so in `solveWith` the `skipped` set is empty. Skipped constraints then count against `converged`, and in the second pass they are solved instead of left out. This is the "broken constraints pull the others out of true" case the option exists to prevent.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: one-shot Iterable not materialized like `held`
- confidence: sure

## `tolerance` in `solveConstraints` doesn't reach the satisfaction check, so a loose tolerance never converges
- where: packages/geom/src/constraints/solve.ts:269 (`solveWith`)
- scenario: Call `solveConstraints(points, cs, { tolerance: 1e-2 })`. The loop stops once every residual is under 1e-2, at 5e-3 say. The `converged` test admits `Math.max(tolerance, CONSTRAINT_TOLERANCE)` = 1e-2. But `unsatisfiedConstraints` gets no `tolerance` and checks against 1e-3, so it lists the constraint and `converged` comes out false, even though the solve stopped where it was told to. The option says it is "The largest residual the solve stops at", yet the check uses a different threshold.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: option dropped on the unsatisfiedConstraints path
- confidence: sure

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
