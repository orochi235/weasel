## `skip` is read twice from a one-shot Iterable, so a generator's skips vanish on the second pass and in the result
- where: packages/geom/src/constraints/solve.ts:207 (buildSystem), :262 (solveWith), :197 (solveConstraints)
- scenario: `solveConstraints(points, cs, { held: [0], skip: (function* () { yield 2; })() })`. `skip` is typed `Iterable<number>`, but unlike `held` and `heldHandles`, `solveConstraints` never turns it into an array. `buildSystem` in the first pass (held mobility 0) uses it up. If that pass doesn't converge, the second pass's `buildSystem` sees an empty `skip`, so constraint 2 goes into the solve and pulls the others out of true. Even with one pass, `solveWith`'s own `new Set(opts.skip ?? [])` comes back empty, so `collapsedBy` checks the skipped constraint and `converged` is false because constraint 2 shows up as unsatisfied and not skipped. Expected: `skip` behaves like `held`, turned into an array once.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: Iterable option not materialized
- confidence: sure

## A `tolerance` looser than CONSTRAINT_TOLERANCE stops the solve early and then reports failure
- where: packages/geom/src/constraints/solve.ts:262-273 (solveWith)
- scenario: `solveConstraints(points, cs, { tolerance: 0.01 })`. The loop stops once `maxAbs(r) <= 0.01`, say at a residual of 0.005. `unsatisfiedConstraints` is called without a tolerance, so it checks against 1e-3, lists the constraint as unsatisfied, and `converged` is false. The `maxAbs(r) <= Math.max(tolerance, CONSTRAINT_TOLERANCE)` clause clearly means to accept that solve. With `held` anchors, the failed first pass also triggers the second pass, which moves the held anchors when it didn't need to. Expected: the unsatisfied check uses `Math.max(tolerance, CONSTRAINT_TOLERANCE)` too, or the loop keeps going down to CONSTRAINT_TOLERANCE.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: stop threshold and satisfaction threshold disagree
- confidence: sure

## A NaN residual counts as holding, and silently stops the whole solve
- where: packages/geom/src/constraints/check.ts:104 (unsatisfiedConstraints); packages/geom/src/constraints/solve.ts:118, :245 (maxAbs, solveWith loop)
- scenario: a saved `{ kind: 'length', segment: [0, 1], length: NaN }` (or any NaN coordinate). `constraintFits` only checks anchors, so the constraint applies. Its residual is NaN, which makes `maxAbs(r)` NaN, so the `while (maxAbs(r) > tolerance …)` loop never runs, and no other constraint gets solved either. `Math.abs(NaN) > tolerance` is false, so `unsatisfiedConstraints` reports the NaN constraint as holding: `converged` is false but `unsatisfied` doesn't name the culprit. Expected: a non-finite residual counts as unsatisfied (`!(Math.abs(r) <= tol)`), and a non-finite `length` doesn't apply.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/points.ts
- size: line
- cause: NaN-unsafe comparisons
- confidence: sure

## The collapse check exempts only pairs joined directly, so a chain of `coincident` constraints makes a valid solve report failure
- where: packages/geom/src/constraints/check.ts:43-46 (collapsedBy)
- scenario: anchors 0, 1, 2 with `coincident [0,1]`, `coincident [1,2]` and `horizontal [0,2]` (or `parallel`/`equalLength` on [0,2]), with 0 and 2 more than 0.01 apart before the solve. The solve merges all three, which is what the user asked for. But `joined` only holds the keys `0,1` and `1,2`, so `horizontal [0,2]` counts as having held "only by collapsing". It lands in `unsatisfied` and `converged` is false. `joined` also includes `coincident` constraints that are skipped or don't apply. Expected: anchors joined through any chain of coincident or zero-length constraints that took part in the solve are exempt (union-find over the active ones).
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: non-transitive join set
- confidence: sure

## `conflictingConstraints` can return [] for a set that does not solve
- where: packages/geom/src/constraints/conflicts.ts:65-73 (conflictingConstraints)
- scenario: two independent groups that each converge alone, where the joint solve doesn't converge within `maxIterations` (100) or stalls: one damping λ is shared across all rows, so a step that a stiff group needs gets rejected for everyone. `holds(applies)` is false, every `holds(group)` is true, so the function answers "no conflicts" (only the constraints that can't apply) while `solveConstraints` on the full set still reports `converged: false`. A caller that shows the conflicts then shows none for a solve that failed. Expected: when every component holds alone, say so in the answer (for example, treat the full set as holding), so the two answers agree.
- evidence: read
- severity: low
- size: function
- cause: joint and per-component solves can disagree
- confidence: likely

## `handlesMoved`'s rounding tolerance scales with the handle offset, not the coordinate, so far from the origin a translated anchor's handles count as edited
- where: packages/geom/src/constraints/pathsEdit.ts:78-79 (handlesMoved)
- scenario: an anchor at x = 2e8 with a handle 10 units out, translated by an edit. Each offset `h.x - p.x` picks up rounding of about ulp(2e8) ≈ 3e-8, but the allowance is `1e-9 * (1 + |offset|)` ≈ 1.1e-8. The handle is flagged as moved and goes into `heldHandles`. If a `tangent` reads it, the first solve pass can't turn it, and the fallback pass turns the opposite handle instead of sharing the turn. Expected: scale the allowance by the anchor's absolute coordinate (`1e-9 * (1 + |p.x| + |h.x|)`), which is where the rounding comes from.
- evidence: read
- severity: low
- size: line
- cause: tolerance scaled by the wrong magnitude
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

<!-- done: 6 findings, files read: 10 -->
