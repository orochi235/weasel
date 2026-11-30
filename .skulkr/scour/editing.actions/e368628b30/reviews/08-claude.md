# Findings: editing.actions

## Reorder rewrites a selected page's slot in the page run directly, bypassing the page API and desyncing the pages document
- where: packages/editing/src/actions/reorder/reorder.ts:36 (reorderSelection), :55 (reorderPlan)
- scenario: the operands hold a page node (alone or with shapes), and the user presses Cmd+] / Cmd+[. `reorderSelection` passes `selection.get()` straight to `reorderPlan` and `ops.reorder`, so the page node's place among the page run's children changes. The page order lives in the pages document (`pagesOf(scene).pages`, edited by `movePage` in `packages/core/src/core/pages/pageEdits.ts`), which does not change, so the child order and the page list disagree. Every other command in this area strips page structure first (`withoutPageStructure` in align, distribute, flip, rotate, delete, swap via `operandContent`, transformAgain); delete's doc says "pages are removed through the page API". Reorder should strip page structure too (or route a page to `movePage`), and `reorderEnabled` should answer from the stripped list.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/reorder/reorder.ts
- size: line
- cause: page structure not filtered from operands
- confidence: likely

## `selectFromLasso` aborts the whole lasso when the adapter has no `getSelection`, instead of leaving it to the next behavior
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso onEnd)
- scenario: a lasso tool's behaviors are `[selectFromLasso(), someOtherBehavior]` over an adapter without `getSelection`. `onEnd` returns `null`, which `reduceBehaviorEnd` treats as first-non-undefined and aborts the gesture, so `someOtherBehavior`'s `onEnd` never runs and nothing commits. The same function returns `undefined` when the adapter lacks hit tests ("leaves a real lasso to the next behavior"); a behavior that cannot act should answer `undefined` in both cases.
- evidence: read
- severity: low
- size: line
- cause: null (abort) where undefined (pass) is meant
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
