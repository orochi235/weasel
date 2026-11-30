# Findings: editing.actions

## A clone behavior that answers an empty batch is reported as committed and erases Transform Again's record
- where: packages/editing/src/actions/clone/action.ts:150 (commitClone)
- scenario: a clone behavior's `onEnd` returns `[]` (it claims the drag and writes nothing). `commitClone` returns `{ committed: true, repeat: null }`, so `onEnd` calls `forgetTransform(scene)` and `runBehaviorSettled(..., true)`, although the document did not change. The user's last move/rotate can no longer be repeated with Cmd+D after an alt-drag that did nothing. It should report `committed: false`, like the zero-delta path and the `null` answer.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/clone/action.ts
- size: line
- cause: empty answer treated as commit
- confidence: likely

## Reorder does not drop page structure from the operands, so Cmd+[ / Cmd+] reorders selected pages
- where: packages/editing/src/actions/reorder/reorder.ts:33 (reorderSelection), :52 (reorderPlan)
- scenario: the selection holds a page (or the page run) along with shapes, and the user presses Cmd+]. `reorderPlan` and `ops.reorder` both take the raw `selection.get()`, so the page moves among the run's children. Every other selection command in this area (delete, align, distribute, flip, rotate, swap, clone through `rootsAmong`) first applies `withoutPageStructure`, and delete's doc says pages change only through the page API. So reorder answers the "does page structure take part" question differently from its siblings.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/reorder/reorder.ts
- size: line
- cause: missing withoutPageStructure filter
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
