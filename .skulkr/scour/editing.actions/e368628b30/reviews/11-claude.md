## Make Boolean Group builds its group from raw operands, page structure included, while its gate counts only content
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:95 (makeBooleanGroupAction run / enabled; booleanGroupOps)
- scenario: a host selection holding a page plus two shapes (`withoutPageStructure`'s doc says a caller's selection api "may have filled with anything"). `enabled` passes `requiresContent(2)` (which strips pages), but then `rootsAmong(scene, operands)` and `booleanGroupOps(scene, operands.get())` take the raw list. If the shapes sit on that page, `rootsAmong` drops them under the page and the action answers SelectionRequired though two shapes are selected; if the page shares the shapes' layer, `booleanGroupOps` emits a `reparent` of the page itself under the new boolean group, bypassing the page API. Every sibling action (delete, align, distribute, flip, rotate, swap) strips page structure first; this one should pass `operandContent(deps)` / `withoutPageStructure` too.
- evidence: read (`requiresContent` and `withoutPageStructure` in core read to confirm the mismatch)
- severity: medium
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts
- size: line
- cause: page structure not filtered before grouping
- confidence: likely

## Reorder moves pages in the page run when the selection holds one
- where: packages/editing/src/actions/reorder/reorder.ts:31 (reorderSelection), :55 (reorderPlan)
- scenario: a selection holding a page and a shape, then Cmd+] → `ops.reorder({ ids })` gets the page too, so it reorders the page among its siblings in the page run through the child-order adapter instead of the page API, and `enabled` reports `true` from the page alone even with no content selected. Delete's doc states pages are changed only through the page API, and the other editing actions drop page structure with `withoutPageStructure` / `operandContent`; reorder never does.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/reorder/reorder.ts
- size: line
- cause: page structure not filtered
- confidence: likely

## Alt-drag clone copies page structure in the selection
- where: packages/editing/src/actions/clone/action.ts:186 (cloneAction start)
- scenario: a selection holding a page (filled by a host's selection api) and a shape, Alt-drag → `ids = selection.get()` goes unfiltered into `rootsAmong` and `copyOps`, so the page node (with its subtree) is inserted as a copy through plain insert ops, bypassing the page API, unlike Duplicate/Delete/Transform Again, which read `operandContent`.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/clone/action.ts
- size: line
- cause: page structure not filtered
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

<!-- done: 3 findings, files read: 35 -->
