## `coincident` and `onPath` are judged per axis while `fixed` is judged by distance, so the same miss passes one and fails the other
- where: packages/geom/src/constraints/check.ts:142 (unsatisfiedConstraints)
- scenario: a `coincident` pair whose anchors sit (0.0009, 0.0009) apart, 1.27e-3 by distance, passes: each row is ≤ 1e-3. A `fixed` anchor the same offset from its reference fails, because line 133 compares `Math.hypot` against the tolerance. `onPath` (anchor less the point on the segment) works like `coincident`. So "holds within CONSTRAINT_TOLERANCE" means a box for two kinds and a disc for a third. `settle` (solve.ts `maxAbs`) also stops on the box rule.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: two-row residuals checked row by row instead of by their norm
- confidence: sure

## The solve inside `constrainPathsEdit` judges float32-stored points at float64, so paths far from the origin fall back to moving held anchors and get rewritten when nothing changed
- where: packages/geom/src/constraints/solve.ts:314 (judge), packages/geom/src/constraints/pathsEdit.ts:191 (constrainPathsEdit)
- scenario: `broken` (pathsEdit.ts:173) passes `float32: true`, so a `length` constraint at x ≈ 3e4, off by float32 rounding (ulp ≈ 0.002), counts as holding and goes into the solve. There `judge` → `unsatisfiedConstraints` gets no `float32`, and `settle` stops at 1e-7, so the constraint reads as failing. The solve then:
  (a) moves its anchors by sub-ulp amounts, so `withAnchorPoints` returns a new path object for a path whose stored floats round back to the same values. That breaks its own "`path` itself when none moved" contract, and a caller commits a no-op.
  (b) where every anchor of the constraint is held (an untouched item in a multi-item edit, or anchors the edit translated), fails the zero-mobility first pass in `solveConstraints` (`settled` is false). It then reruns with `HELD_MOBILITY`, so every dragged anchor in the edit may give way, not only the noisy one.
  The result reports the constraint satisfied, but once stored as float32 it carries the same rounding again on the next edit. The two checks should use one precision rule.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts, packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: float32 allowance applied to the pre-edit check only, not to the solve's own judgment
- confidence: likely

## In the fallback pass an untouched path's anchors give way exactly as much as the dragged ones, so a link between them meets halfway
- where: packages/geom/src/constraints/pathsEdit.ts:181 (constrainPathsEdit `still`/`held`), packages/geom/src/constraints/solve.ts:244 (solveConstraints)
- scenario: two items. Item 0 is edited: anchor A is dragged. Item 1 is untouched, without `yields`. A `coincident` link joins A to item 1's anchor B. Both A (moved) and B (`still`) go into `held`. The first pass gives both mobility 0, so it cannot settle. The second pass gives both `HELD_MOBILITY`, so the minimum-weighted step moves each half the gap, and the dragged anchor slides half the distance off the cursor. The code comment says an untouched path "gives way only when the edited ones cannot", and `yields` is documented as the opt-in for giving way "as freely as any the edit did not move". So untouched anchors are meant to rank between free and dragged, but they share one mobility with dragged anchors.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts, packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: one held tier where the docs describe two (dragged, untouched)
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
