## Make Boolean Group acts on raw operands, page structure included
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:86 (makeBooleanGroupAction run / enabled)
- scenario: the selection holds a page plus content (e.g. a page and a shape on the pasteboard, on the same layer). `run` and `enabled` pass `operands.get()` straight to `booleanGroupOps`/`rootsAmong`, so the page counts as an operand and gets reparented under the new boolean group. With a page and two shapes on it selected, `rootsAmong` collapses to `[page]` and `enabled` answers SelectionRequired, even though there are two content operands. Every other command in this area strips pages first (`withoutPageStructure`/`operandContent`). The fix is to filter with `operandContent(deps)` before calling `booleanGroupOps` and `rootsAmong`.
- evidence: read
- severity: medium
- size: line
- cause: page structure not filtered
- confidence: likely

## selectFromLasso aborts the whole lasso when the adapter has no getSelection
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:55 (selectFromLasso onEnd)
- scenario: the lasso behavior runs over an adapter with no `getSelection`. `onEnd` returns `null`, which `reduceBehaviorEnd` reads as "abort", so the gesture commits nothing and later behaviors never run. This contradicts the doc, which says an unusable adapter "leaves a real lasso to the next behavior" (the `return undefined` path a few lines below). It should return `undefined`.
- evidence: read
- severity: low
- size: line
- cause: null vs undefined in first-wins reduce
- confidence: likely

## A single fast lasso flick reads as a click and clears the selection
- where: packages/editing/src/actions/lassoSelect/action.ts:201 (endLasso), packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:19 (isTinyLasso)
- scenario: the pointer moves far within the gesture's first one or two move events, so only one vertex is added past the start, and the release point is never appended. `vertices.length === 2` makes `isTinyLasso` true, so a lasso dragged across shapes clears the selection instead of hitting what the stroke crossed. `isTinyLasso`'s doc assumes three vertices means "moved two spacings", but one move can cover any distance. The fix is to judge tininess by extent (as `areaSelect` does), or to append the final pointer position before testing.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
- size: function
- cause: vertex count used as distance proxy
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
