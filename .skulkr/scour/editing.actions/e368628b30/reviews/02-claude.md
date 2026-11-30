# Findings: editing.actions

## Make Boolean Group reads the raw operands, page structure included, while its gate counts content without it
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:89 (makeBooleanGroupAction run / enabled)
- scenario: selection holds a page plus two shapes on it (e.g. picked in a layers panel). `requiresContent(2)` passes (it strips page structure via `operandContent`), but `run` and the rest of `enabled` pass `operands.get()` unfiltered to `rootsAmong`/`booleanGroupOps`. The shapes are the page's descendants, so `rootsAmong` keeps only the page: the action answers SelectionRequired and does nothing, where every sibling command (align, flip, rotate, delete, distribute) strips page structure first and would act on the two shapes. With shapes off the page, the page itself becomes an operand and is reparented under the new boolean group.
- evidence: read (`operandContent` in packages/core/src/interactions/actions/defaults/requiresOperands.ts:20 strips page structure; this file never does)
- severity: medium
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts
- size: line
- cause: operands not filtered by withoutPageStructure
- confidence: likely

## selectFromLasso aborts the whole lasso when the adapter has no getSelection, contradicting its fall-through contract
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso onEnd)
- scenario: an adapter lacking `getSelection` makes `onEnd` return `null`, which `reduceBehaviorEnd` treats as abort, so no later behavior and no default selection runs. The doc says an adapter it cannot use "leaves a real lasso to the next behavior", which is `undefined` (as the no-hit-test branch below returns).
- evidence: read
- severity: low
- size: line
- cause: null vs undefined in the reducer contract
- confidence: likely

## Clone behaviors are told draggedIds that need not be keys of origin/current
- where: packages/editing/src/actions/clone/behaviors.ts:36 (startCloneBehaviors)
- scenario: alt-drag a group whose pose derives from its children. `draggedIds` is the copied roots (the group), but `origin`/`current` are keyed by `translateTargets` (the children), so a behavior that reads `gctx.origin.get(draggedIds[i])` or `current.get(...)` gets `undefined` for the group, where the move action's gesture context keys both by the same ids.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/clone/action.ts
- size: function
- cause: roots vs translate targets keyed differently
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
