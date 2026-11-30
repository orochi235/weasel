## Reorder moves page structure that every other selection command leaves alone
- where: packages/editing/src/actions/reorder/reorder.ts:33 (reorderSelection), :52 (reorderPlan), :86 (reorderEnabled)
- scenario: a selection holding a page (or the page run) beside a shape, e.g. picked in a layers panel, then Cmd+] / Cmd+Shift+[. `reorderSelection` passes `selection.get()` straight to `reorderPlan` and `ops.reorder`, so the page is restacked among the page run (and `enabled` answers true for a page-only selection). Delete, align, distribute, flip, rotate, swap and Transform Again all strip it with `withoutPageStructure` / `operandContent` ("pages are removed through the page API"); reorder should too, and reorder only the content.
- evidence: read (no `withoutPageStructure` in reorder.ts or core/ops)
- severity: medium
- fix: packages/editing/src/actions/reorder/reorder.ts
- size: line
- cause: page-structure filter missing on one path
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

<!-- done: 1 findings, files read: 35 -->
