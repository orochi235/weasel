## Reorder acts on page structure: a selected page is restacked among the scene roots, bypassing the page API
- where: packages/editing/src/actions/reorder/reorder.ts:33 (reorderSelection), :55 (reorderPlan)
- scenario: a selection that holds a page (or the page run) plus content, then Cmd+] / Cmd+Shift+] → `ops.reorder` moves the page among the roots like any node. Every other selection command in this area (delete, align, distribute, flip, rotate, swap, transform again) strips page structure with `withoutPageStructure`/`operandContent` first, and delete's doc says pages are changed only through the page API. Reorder should filter the same way.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/reorder/reorder.ts
- size: line
- cause: no withoutPageStructure filter
- confidence: likely

## Make Boolean Group does not strip page structure, so it can reparent pages under a boolean group
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:29 (booleanGroupOps)
- scenario: two pages selected along with content on them → `requiresContent(2)` passes on the content, `rootsAmong` collapses the selection to the two pages, which share a layer, so `booleanGroupOps` inserts a boolean group and reparents both pages into it. Group and the other commands drop page structure before choosing operands; this one doesn't.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts
- size: line
- cause: no withoutPageStructure filter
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

<!-- done: 2 findings, files read: 35 -->
