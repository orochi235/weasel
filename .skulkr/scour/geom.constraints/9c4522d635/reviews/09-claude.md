## `skip` is read three times as an `Iterable`, so a one-shot iterable is lost after the first read
- where: packages/geom/src/constraints/solve.ts:228 (solveConstraints), 197 (buildSystem), 270 (solveWith)
- scenario: `solveConstraints(points, cs, { held: [0], skip: brokenSet.values() })`, or a generator, which the `Iterable<number>` type allows. Pass 1's `buildSystem` uses up the iterator. Pass 1's `skipped` set is then empty, so the skipped constraints count against `converged`, which comes back false. Pass 2's `buildSystem` sees no skips, so the constraints the caller marked "known not to hold" go into the solve and pull the others out of true. Expected: the indices are skipped in both passes and excluded from `converged`. `held` and `heldHandles` are copied into arrays at the top of `solveConstraints` for exactly this reason; `skip` is not.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: iterable option not materialized
- confidence: sure

## A `tolerance` above `CONSTRAINT_TOLERANCE` can never report `converged`
- where: packages/geom/src/constraints/solve.ts:271 (solveWith)
- scenario: `solveConstraints(points, cs, { tolerance: 0.01 })`. The loop stops at a residual of, say, 0.005, and `maxAbs(r) <= max(0.01, 1e-3)` passes. But `unsatisfiedConstraints` gets no `tolerance`, so it judges at the default 1e-3 and lists the constraint, and `converged` comes back false. With `held` set, pass 1 is then thrown away for that reason alone, and pass 2 moves the held (dragged) anchors when it did not need to. Two different tolerances decide whether the same residual holds.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: option dropped on the unsatisfied path
- confidence: sure

## `handlesMoved` scales its rounding allowance by the handle offset, not the anchor's coordinate, so it fails far from the origin
- where: packages/geom/src/constraints/pathsEdit.ts:76 (handlesMoved, `near`)
- scenario: Anchors near x = 1e8, with handles about 10 units long, are translated by an edit. Each offset `h.x - p.x` picks up rounding of about ulp(1e8) ≈ 1.5e-8. The allowance is `1e-9 * (1 + |offset|)` ≈ 1.1e-8, so these untouched handles count as moved and go into `heldHandles`. On a tangent anchor, the first pass then holds handles the edit never turned. The comment says the check exists to absorb exactly this rounding, but the allowance needs to scale with the anchor's position.
- evidence: read
- severity: low
- size: line
- cause: tolerance relative to wrong magnitude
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
