## A link naming an anchor its paths lack comes back `constraint: null`, unlike an item's own misfit, which comes back unchanged
- where: packages/geom/src/constraints/pathsEdit.ts:149 (constrainPathsEdit)
- scenario: a `PathLink` whose constraint names anchor 9 over paths with 6 anchors in total (the link was made before another edit, outside `constrainPathsEdit`, removed anchors). `linkToGlobal` answers `undefined`, the link becomes the placeholder `{ kind: 'fixed', anchor: -1 }`, `remapConstraints` drops it, and `outLinks` keeps `{ constraint: null, satisfied: false }`. That is the answer documented for "the edit removed an anchor it names", so a caller writing links back deletes it without being told. An item's own constraint in the same state is kept and reported in `unsatisfied` (the fix in 130cf9f36a); links were left on the old path, so one decision gets two answers.
- evidence: read
- severity: low
- size: function
- cause: link misfit replaced by a placeholder the renumbering discards
- confidence: likely

## A constraint group solved again on its own replaces the joint result even when the rerun ends worse
- where: packages/geom/src/constraints/solve.ts:262 (solveWith)
- scenario: the joint solve leaves a group at worst residual 5e-6. That is above `tolerance` (1e-7), so `fails` reruns the group, but below `judgedAt` (1e-3), so the group already counts as holding. The rerun starts again from `start`, and if it stalls or runs out of `maxIterations` above 1e-3, `x[v] = again.y[v]` overwrites the acceptable joint answer and `worst` takes the rerun's figure. The group is then reported unsatisfied and `converged` goes false where the joint solve had succeeded. The rerun's result should be kept only when its worst residual beats the joint one.
- evidence: read
- severity: low
- size: function
- cause: rerun result adopted without comparing it to the joint result
- confidence: likely

## A negative `length` counts as applying, and in `collapsedBy` it counts as joining its two anchors
- where: packages/geom/src/constraints/check.ts:62 (collapsedBy)
- fix: packages/geom/src/constraints/points.ts
- scenario: `{ kind: 'length', segment: [0, 1], length: -5 }`. `constraintApplies` checks only `Number.isFinite`, so the constraint goes into the solve and can never hold: its residual is `len + 5`. `collapsedBy` then reads `c.length <= CONSTRAINT_TOLERANCE` as a zero-length join, so a `horizontal` and a `vertical` on the same segment that hold only because it collapsed are exempted from the collapse check. A negative length should fail to apply, the way a non-finite one does, and should never count as a join.
- evidence: read
- severity: low
- size: line
- cause: sign of `length` never checked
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
