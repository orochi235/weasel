## Make Boolean Group answers the page in a selection two ways: `requiresContent` drops it, `rootsAmong` keeps it and swallows its children
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:27 (booleanGroupOps), :97 (enabled)
- scenario: the selection holds a page and two shapes on it (e.g. a select-all that takes the page). `requiresContent(2)` strips page structure and passes; `rootsAmong(scene, operands)` keeps the page, which is the shapes' ancestor, so the roots are just `[page]` and the action answers SelectionRequired, though two content shapes are selected. Every sibling transform (align, distribute, flip, rotate, delete) strips page structure with `withoutPageStructure` first; this one should too, before `rootsAmong` in both `enabled` and `booleanGroupOps`.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts
- size: line
- cause: page structure not stripped before rootsAmong
- confidence: likely

## A rotate behavior that returns only a pose resets the turn to an absolute angle of 0 under a descriptor without `getRotation`
- where: packages/editing/src/actions/rotate/frame.ts:69 (shapeDelta)
- scenario: a `RotateBehavior.onMove` returns `{ pose }` and no `rotation`, over a pose descriptor that has `withRotation` (so the node is rotated) but no `getRotation`. `rotation` falls to `0`, so `delta = -originRotation`: the selection snaps to the unrotated angle instead of taking the behavior's pose. The fallback should be the proposed rotation (`proposed.rotation`), not 0.
- evidence: read
- severity: low
- size: line
- cause: wrong fallback for a missing rotation read
- confidence: likely

## Flip's `ops` builder dedupes members with `Array.includes`, quadratic in the selection, and `enabled` runs it
- where: packages/editing/src/actions/flip/action.ts:90 (flipOps)
- scenario: select-all on a scene of a few thousand nodes: `reached.includes(member)` per member makes the shape-source collection O(n²) (25M comparisons at 5,000 nodes), and `enabled` calls `flipOpsFor` every time the command's availability is asked (menus, toolbars), not only on run. A `Set` beside `reached` makes it linear.
- evidence: read
- severity: low
- size: line
- cause: array membership test in a loop
- confidence: sure

## Files read
packages/editing/src/actions/align/action.tsx
packages/editing/src/actions/align/align.ts
packages/editing/src/actions/align/index.ts
packages/editing/src/actions/clipboard/action.ts
packages/editing/src/actions/clone/action.ts
packages/editing/src/actions/clone/behaviors.ts
packages/editing/src/actions/delete/delete.ts
packages/editing/src/actions/derivedBox.ts
packages/editing/src/actions/distribute/action.tsx
packages/editing/src/actions/distribute/distribute.ts
packages/editing/src/actions/distribute/index.ts
packages/editing/src/actions/distribute/plan.ts
packages/editing/src/actions/flip/action.ts
packages/editing/src/actions/flip/helpers.ts
packages/editing/src/actions/group/enterGroup.ts
packages/editing/src/actions/lassoSelect/action.ts
packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
packages/editing/src/actions/lassoSelect/index.ts
packages/editing/src/actions/lassoSelect/options.ts
packages/editing/src/actions/lockedWrites.ts
packages/editing/src/actions/pathfinder/action.tsx
packages/editing/src/actions/pathfinder/booleanGroupAction.ts
packages/editing/src/actions/pathfinder/keymap.ts
packages/editing/src/actions/reorder/reorder.ts
packages/editing/src/actions/rotate/action.ts
packages/editing/src/actions/rotate/commit.ts
packages/editing/src/actions/rotate/frame.ts
packages/editing/src/actions/rotate/replay.ts
packages/editing/src/actions/rotate/session.ts
packages/editing/src/actions/select/areaSelect.ts
packages/editing/src/actions/select/clearSelection.ts
packages/editing/src/actions/swap/action.ts
packages/editing/src/actions/swap/swapOps.ts
packages/editing/src/actions/transformAgain/action.ts
packages/editing/src/actions/transformAgain/transformSelection.ts

<!-- done: 3 findings, files read: 35 -->
