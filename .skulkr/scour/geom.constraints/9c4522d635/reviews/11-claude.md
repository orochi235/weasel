## A constraint between two `fixed` anchors far from the origin is reported broken by every edit: the before-check allows float32 rounding, the after-check does not
- where: packages/geom/src/constraints/pathsEdit.ts:182 (constrainPathsEdit)
- scenario: a path at x ≈ 20000 (float32 ulp ≈ 0.002) with `fixed` on anchors 0 and 1 and `length` (or a `horizontal` in a turned `axisAngle`, or `parallel`) on segment [0,1]. The last solve made the length exact in float64, but storing it in the path's Float32Array leaves a residual of about 0.002. On the next edit of any other anchor, `broken` is judged with `float32: true`, so the constraint counts as holding and goes into the solve. Both anchors are pinned (mobility 0), so the solve cannot move them. `judge` in solve.ts then checks the result at 1e-3 with no float32 allowance, so the constraint lands in `unsatisfied` and `converged` is false. The constraint held before the edit and the edit never touched it. It should be judged the same way on both sides; one fix is to pass `float32` through to the final judgment for path solves.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts, packages/geom/src/constraints/solve.ts
- size: function
- cause: tolerance decision made two ways (float32 slack before, none after)
- confidence: likely

## A link whose `paths` names an item index past the end throws a TypeError when the result is built
- where: packages/geom/src/constraints/pathsEdit.ts:225 (constrainPathsEdit, link output)
- scenario: `constrainPathsEdit(items, [{ paths: [0, 5], constraint: { kind: 'horizontal', segment: [0, 1] } }])` with only two items, where both anchors fall in item 0. In `linkToGlobal`, `counts[5]` is undefined, so only the later local offsets turn NaN, and anchors 0 and 1 still map. The link survives the remap and the solve. Then the output step runs `starts(link.paths.map((p) => now[p].length))` and throws `Cannot read properties of undefined`. A link left over after its second path was deleted reaches this. It should come back as a failing or null link, not throw.
- evidence: read
- severity: low
- size: line
- cause: unvalidated link path index
- confidence: sure

## A link naming an anchor its paths never had comes back as `constraint: null`, losing the constraint, while an item's own misfit comes back unchanged
- where: packages/geom/src/constraints/pathsEdit.ts:166 (constrainPathsEdit)
- scenario: a link `{ paths: [0], constraint: { kind: 'fixed', anchor: 99 } }` on a 5-anchor path. `mapConstraintAnchors` returns null, a placeholder `fixed -1` is pushed, and the remap drops it, so `links[k]` is `{ constraint: null, satisfied: false }`. The doc on `links` says null means "the edit removed an anchor it names", so the caller deletes a link that was never removed. Items handle the same input differently: `misfit` hands the constraint back unchanged and in `unsatisfied` (doc on `items`). Links should get the same treatment.
- evidence: read
- severity: low
- size: function
- cause: misfit handling applied to items only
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
