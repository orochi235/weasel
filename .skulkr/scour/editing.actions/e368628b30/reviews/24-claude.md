## Alt-drag clone copies a selected page (with everything on it) because it never strips page structure
- where: packages/editing/src/actions/clone/action.ts:183 (cloneAction.start)
- scenario: a selection api that hands a page id among the operands (`withoutPageStructure`'s doc: "a caller's own selection api may have filled with anything") plus a shape; Alt-drag. `ids = selection.get()` goes straight to `translateTargets`, `rootsAmong` and `copyOps`, so the page node and its whole subtree are inserted as a copy through ops rather than the page API. Every other scene action in the area (align, distribute, flip, rotate, delete, transformAgain) filters `withoutPageStructure` first; clone should copy only the content.
- evidence: read (copyOps → copiedRoots → rootsAmong has no page gate; nodeGates.ts:55)
- severity: medium
- fix: packages/editing/src/actions/clone/action.ts
- size: line
- cause: missing withoutPageStructure
- confidence: likely

## Reorder actions reorder pages and the page run through child order, bypassing the page API
- where: packages/editing/src/actions/reorder/reorder.ts:33 (reorderSelection), :55 (reorderPlan)
- scenario: operands include a page (or the page run) with Cmd+] / Cmd+[; `ids` is the raw selection, so `ops.reorder` rewrites the page run's child order and `enabled` answers true for it. Delete documents that "pages are removed through the page API" and strips them; reorder should drop page structure the same way (and report NotApplicable when nothing else is left).
- evidence: read
- severity: low
- fix: packages/editing/src/actions/reorder/reorder.ts
- size: line
- cause: missing withoutPageStructure
- confidence: likely

## A rotate behavior returning only a pose snaps the turn to minus the origin angle when the descriptor has no getRotation
- where: packages/editing/src/actions/rotate/frame.ts:71 (shapeDelta)
- scenario: descriptor with `withRotation` but no `getRotation` (optional on PoseDescriptor); a behavior's `onMove` returns `{ pose }` only. `rotation` falls to `?? 0`, so `delta = -originRotation`: a node at 30° jumps to 0° instead of taking the returned pose's turn (and an unrotated node stops turning at all). It should fall back to the proposed rotation (or ignore the result) rather than 0.
- evidence: read
- severity: low
- size: line
- cause: wrong fallback for missing getRotation
- confidence: likely

## Make Boolean Group counts a selected page as an operand
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:27 (booleanGroupOps), :96 (enabled)
- scenario: operands = a page plus two shapes on one layer. `requiresContent(2)` passes on the content, but `booleanGroupOps` takes `rootsAmong(scene, ids)` of the raw ids: the page (an ancestor of on-page shapes) becomes the only root → fewer than two nodes → null → action disabled as NotApplicable; or, with off-page shapes on the page's layer, the page itself is reparented under the boolean group. It should operate on `withoutPageStructure(scene, ids)`.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts
- size: line
- cause: missing withoutPageStructure
- confidence: likely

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

<!-- done: 4 findings, files read: 35 -->
