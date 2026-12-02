## A constraint that cannot apply makes the held-still pass fail, so held anchors always give way
- where: packages/geom/src/constraints/solve.ts:235 (solveConstraints), packages/geom/src/constraints/solve.ts:274 (solveWith)
- scenario: a `tangent` on an anchor whose handle the edit removed (for example, converting a smooth anchor to a corner), alongside a `horizontal` between a dragged anchor and a free one. `buildSystem` leaves the tangent out because `constraintApplies` is false, but `unsatisfiedConstraints` still reports it and it is not in `skip`. So `converged` is false on the `heldMobility = 0` pass even though every constraint the solve took holds. `solveConstraints` then reruns at `HELD_MOBILITY`, and the dragged anchor moves off the cursor by about 1e-3 of the correction. Through `constrainPathsEdit`, a path the edit left alone gives way too. What should happen: `converged` judges only the constraints the solve took, as its doc says ("Whether every constraint the solve took holds"), and the first pass is returned.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: converged counts constraints that do not apply as taken
- confidence: likely

## `skip` is read twice as an Iterable, so a one-shot iterator is lost after the first read
- where: packages/geom/src/constraints/solve.ts:194 (buildSystem), packages/geom/src/constraints/solve.ts:270 (solveWith)
- scenario: `solveConstraints(points, cs, { skip: broken.values() })` (the type is `Iterable<number>`). `buildSystem` uses up the iterator with `new Set(opts.skip)`. The later `new Set(opts.skip)` in `solveWith` is empty, so `collapsedBy` and `converged` treat skipped constraints as taken, and `converged` comes back false. When `held` is given, the second `solveWith` pass builds its system with nothing skipped and solves the constraints the caller asked to leave out. `solveConstraints` already copies `held` and `heldHandles` into arrays for this reason, but not `skip`.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: Iterable option not materialized once
- confidence: sure

## A `tolerance` looser than CONSTRAINT_TOLERANCE stops the loop, then `converged` reports false
- where: packages/geom/src/constraints/solve.ts:272 (solveWith)
- scenario: `solveConstraints(points, cs, { tolerance: 0.01 })`. The loop stops once `maxAbs(r) <= 0.01`, say at 0.005. The `converged` test allows `max(0.01, 1e-3)` for `r`, but `unsatisfiedConstraints` gets no `tolerance` and uses its default of 1e-3, so the constraint is listed as unsatisfied and `converged` is false. The option is honored on one path and dropped on the other. What should happen: `unsatisfiedConstraints` gets `tolerance: Math.max(tolerance, CONSTRAINT_TOLERANCE)`.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: tolerance option not passed to the check
- confidence: sure

## A skipped `onPath` frees an untouched path's anchor from being held
- where: packages/geom/src/constraints/pathsEdit.ts:173 (constrainPathsEdit)
- scenario: two items, item 1 untouched (`after === before`), with an `onPath` on one of its anchors that did not hold before the edit. That constraint goes into `skip`, but `sliding` is built from all of `kept`, skipped ones included. So `still(i)` is false for that anchor and it moves at mobility 1, as freely as the edited path's free anchors, though nothing holds it on a segment during the solve. What should happen: only `onPath` constraints that are not skipped release the anchor.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: line
- cause: sliding set ignores skip
- confidence: sure

## handlesMoved's rounding allowance scales with the handle offset, not the coordinates, so it fails far from the origin
- where: packages/geom/src/constraints/pathsEdit.ts:78 (handlesMoved)
- scenario: an anchor near x = 1e7 with a handle 1 unit away, translated by a drag. `inHandle.x + dx` and `x + dx` each round at about 2e-9, so the offset changes by up to about 4e-9. `near` allows `1e-9 * (1 + |offset|)`, which is 2e-9, so the handle counts as turned and is passed as a `heldHandle`. A tangent there is then held on the first pass, which can fail and push the solve into the pass where held anchors give way. What should happen: the allowance scales with the anchor's coordinates, which is where the rounding comes from.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: line
- cause: tolerance relative to offset, not position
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

<!-- done: 5 findings, files read: 10 -->
