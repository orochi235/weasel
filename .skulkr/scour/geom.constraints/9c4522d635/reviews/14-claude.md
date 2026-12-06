## A link naming an anchor its paths lack is answered as removed (`constraint: null`), where an item's own misfit comes back unchanged
- where: packages/geom/src/constraints/pathsEdit.ts:167 (constrainPathsEdit)
- scenario: a `PathLink` whose constraint names an anchor past the count of its `paths` (the paths lost anchors outside a tracked edit, or `paths` names an item out of range). `linkToGlobal` answers undefined, the link becomes the placeholder `{ kind: 'fixed', anchor: -1 }`, `remapConstraints` drops it, and the output loop leaves `outLinks[k] = { constraint: null, satisfied: false }`. `ConstrainedPathsEdit.links` documents null as "the edit removed an anchor it names", so a caller writing the result back deletes the link. The same case for an item's own constraint (`misfit`, line 159) is kept and returned unchanged in `unsatisfied`. One question — what happens to a constraint naming an anchor its path never had — gets two answers.
- evidence: read
- severity: low
- size: function
- cause: misfit handling added for own constraints only
- confidence: sure

## An untouched path's anchors give way exactly as freely as the dragged ones, not "only when the edited ones cannot"
- where: packages/geom/src/constraints/pathsEdit.ts:199 (constrainPathsEdit, `still`)
- scenario: two items. Item 0's anchor A is dragged; item 1 is untouched (`after === before`, no `yields`), and a `horizontal` link joins A to item 1's anchor B. Both A and B land in `held`, so both get mobility 0 in the first pass (which fails) and then the same `HELD_MOBILITY` (1e-3) in the second. The minimum-norm step splits the correction evenly: A leaves where the user put it by half the offset and B moves by the other half. The inline comment at line 197 ("A path the edit left alone gives way only when the edited ones cannot") and the `yields` doc ("rather than only when the edited paths cannot") both promise that the untouched path gives way after the dragged anchors, which would need a mobility below `HELD_MOBILITY` for `still` anchors.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/pathsEdit.ts, packages/geom/src/constraints/solve.ts
- size: function
- cause: still anchors share held mobility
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

<!-- done: 2 findings, files read: 10 -->
