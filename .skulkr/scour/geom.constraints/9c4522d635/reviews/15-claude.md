## remapConstraints ties a constraint to the wrong copy when an edit duplicates an anchor
- where: packages/geom/src/constraints/pathConstraints.ts:105 (remapConstraints)
- scenario: open path 0-1-2-3 with `horizontal` on segment [1,2]; the edit breaks the path at anchor 1, giving subpaths [0,1] and [1',2,3]. `editAnchorSetTracked` gives the copy 1' the origin of anchor 1 (via `copied`/`byPlace`, not `made`), so `anchorsBefore` maps both new anchors to old 1. `remapConstraints` keeps only the first (`!now.has(old)`), so the constraint becomes [end of subpath 1, old 2] — it now ties the first subpath's end to the second subpath, a pair that is no segment. The next drag of either subpath pulls the other through the constraint, while the segment it was put on ([1',2]) is unconstrained. Should map each constraint onto the copy that still forms its segment (or drop it, as `constrainPathsEdit` already does for `onPath` via `segmentBetween`).
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts, packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: old→new anchor map keeps only the first of several copies
- confidence: likely

## A group's isolated re-solve replaces the whole solve's answer even when it ends worse
- where: packages/geom/src/constraints/solve.ts:276 (solveWith)
- scenario: any group whose residual after the shared solve sits above `tolerance` (1e-7) is re-run from `start` and its coordinates overwritten with the re-run's (`for (const v of own) x[v] = again.y[v]`), and its `worst` replaced, with no check that the re-run did better. A group the shared solve brought to, say, 1e-5 (within `CONSTRAINT_TOLERANCE`, so holding) that the isolated run, starting over from `start` with the same `maxIterations`, leaves at 1e-2 now fails: `converged` turns false and the points come back worse than the solve already had. Should keep the better of the two per group (compare `worst` over the group's rows).
- evidence: read
- severity: low
- size: function
- cause: unconditional overwrite of the shared result
- confidence: likely

## A link naming an anchor outside its paths vanishes from the result as if the edit removed it
- where: packages/geom/src/constraints/pathsEdit.ts:155 (constrainPathsEdit)
- scenario: a `PathLink` whose constraint names an anchor past the total count of its `paths` (or a `paths` entry with no item) maps to the `{ kind: 'fixed', anchor: -1 }` placeholder, which `remapConstraints` drops, so `links[k]` comes back `{ constraint: null, satisfied: false }` — the answer documented for "the edit removed an anchor it names". An item's own misfit instead "comes back unchanged and in `unsatisfied`". A caller acting on `null` (deleting the link node) destroys a link the edit never touched. Should come back unchanged with `satisfied: false`, as own misfits do.
- evidence: read
- severity: low
- size: function
- cause: link misfits share the removed-anchor path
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
