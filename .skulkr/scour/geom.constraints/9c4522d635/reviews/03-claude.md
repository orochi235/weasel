## Constraints solved in float64 are written back to Float32 path coords and fail the 1e-3 tolerance far from the origin, so the next edit marks them broken and stops enforcing them
- where: packages/geom/src/constraints/pathsEdit.ts:150 (constrainPathsEdit, `broken`), packages/geom/src/constraints/pathConstraints.ts:62 (withAnchorPoints)
- scenario: a path whose anchors sit at |x| or |y| above about 8192 (PolygonPath.coords is a `Float32Array`, packages/geom/src/path.ts:30, and its ulp there is about 1e-3) has a `length`, `equalLength`, `onPath`, `parallel` or `tangent` constraint. The solve meets it to 1e-7 in float64. `withAnchorPoints` writes the anchors into float32 coords, each one rounded on its own, so the length or residual is off by up to about one ulp (≈2e-3 at 2e4), which is past `CONSTRAINT_TOLERANCE`. On the next edit, `unsatisfiedConstraints(wasAll, …)` puts it in `broken`, so it is skipped: the solve no longer enforces it, and it is reported unsatisfied from then on. The returned path also fails the check right away, even though `converged` says true. Expected: the tolerance, or what counts as held before the edit, should allow for float32 storage at the path's scale.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: absolute tolerance below float32 resolution of stored coords
- confidence: likely

## `skip` is iterated more than once, so a one-shot iterable is used up by the first solve pass and dropped for the rest
- where: packages/geom/src/constraints/solve.ts:217 (solveConstraints), solve.ts:182 (buildSystem), solve.ts:269 (solveWith)
- scenario: a caller passes `skip: map.keys()` or a generator; the type is `Iterable<number>`. `solveConstraints` copies `held` and `heldHandles` into arrays, but passes `skip` on as given. The first `solveWith` iterates it in `buildSystem`. Its own `new Set(opts.skip ?? [])` then gets nothing, so the skipped constraints count against `converged` and are checked by `collapsedBy`. When there are held anchors, the second pass's `buildSystem` sees no skip at all and solves the constraints the caller meant to leave out. Expected: skip is read once, the way held and heldHandles are.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: line
- cause: Iterable option consumed once per pass, not copied
- confidence: sure

## An item's constraint naming an anchor its path lacks disappears from the output without being reported
- where: packages/geom/src/constraints/pathsEdit.ts:137 (constrainPathsEdit)
- scenario: an item's constraint names an anchor at or past its path's anchor count, e.g. saved data from a path that later lost an anchor without going through this function. It is replaced by `{ kind: 'fixed', anchor: -1 }`, which `remapConstraints` drops because `now.get(-1)` is undefined. So it is missing from `items[i].constraints`, and `unsatisfied` never names it. A caller that writes the constraints back deletes it from scene data, and nothing tells them. `converged` stays true. Expected: it is reported as unsatisfied, as `unsatisfiedConstraints` does for a constraint that cannot apply, or the doc says invalid constraints are pruned.
- evidence: read
- severity: low
- size: function
- cause: placeholder constraint dropped by remap like a removed anchor
- confidence: sure

## An untouched path's anchor stops being held when it carries an `onPath` constraint that was already broken and is skipped
- where: packages/geom/src/constraints/pathsEdit.ts:177 (constrainPathsEdit, `sliding`)
- scenario: in a multi-path edit, an untouched, non-yielding path has an anchor with an `onPath` constraint that did not hold before the edit, so it is in `skip`. `sliding` takes every `onPath` in `kept`, skipped ones included. So `still(i)` is false and that anchor is not held: it gives way as freely as any free anchor to satisfy links, though the doc says an untouched path's anchors move only when the edited paths cannot. Expected: `sliding` reads only the constraints the solve takes.
- evidence: read
- severity: low
- size: line
- cause: sliding set built from kept, not kept minus skip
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

<!-- done: 4 findings, files read: 10 -->
