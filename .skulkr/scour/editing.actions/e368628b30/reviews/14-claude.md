## Reorder acts on selected pages and the page run, which every other scene action leaves out
- where: packages/editing/src/actions/reorder/reorder.ts:31 (reorderSelection), :55 (reorderPlan), :79 (reorderEnabled)
- scenario: a selection holding a page (or a page with content) and Cmd+] / Cmd+Shift+] → `reorderPlan` and `ops.reorder` take the page id as-is and rewrite the page run's child order, reordering pages outside the page API; `enabled` answers true for a page-only selection. Align, distribute, flip, rotate, delete, clone (`rootsAmong`) and `requiresContent` all filter through `withoutPageStructure` first ("no action copies or moves them"). Expected: page structure dropped before planning, and a page-only selection disabled.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/reorder/reorder.ts
- size: function
- cause: missing withoutPageStructure filter
- confidence: likely

## selectFromLasso aborts the whole lasso when the adapter has no getSelection, instead of deferring to the next behavior
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso onEnd)
- scenario: a behavior list `[selectFromLasso(), other]` over an adapter lacking `getSelection` → `onEnd` returns `null`, and `reduceBehaviorEnd` is first-non-undefined-wins, so `null` aborts the gesture and `other` never runs. The same function's doc says an adapter it can't use "leaves a real lasso to the next behavior", and its hit-test branch returns `undefined` for exactly that. Expected `undefined`.
- evidence: read
- severity: low
- size: line
- cause: null where undefined means "not mine"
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
