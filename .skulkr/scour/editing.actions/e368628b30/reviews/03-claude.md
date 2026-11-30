# Findings: editing.actions

## Cut ignores a host's `createDeleteAction({ commit })` override and always deletes through `commitDeleteToScene`
- where: packages/editing/src/actions/clipboard/action.ts:59 (clipboardCutAction.invoker.run)
- scenario: a host registers `createDeleteAction({ commit: myCommit })` so deletion goes through its own path (soft delete, server call, extra cleanup). Delete/Backspace runs `myCommit`; Cmd+X copies and then calls `commitDeleteToScene` directly, removing the nodes straight from the scene and skipping the host's commit. Delete and Cut answer "how is the selection removed" two different ways, while the doc on Cut says it performs "the same batched delete `deleteAction` performs".
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clipboard/action.ts, packages/editing/src/actions/delete/delete.ts
- size: function
- cause: cut hard-wires the default commit instead of sharing the delete action's
- confidence: likely

## Make Boolean Group gates on page-stripped content but builds from raw operands, so page structure can become an operand
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:84 (makeBooleanGroupAction.enabled / run, booleanGroupOps)
- scenario: the selection holds a page plus two shapes, one on that page and one on another page. `requiresContent(2)` counts the shapes and passes. But `rootsAmong(scene, operands)` and `booleanGroupOps(scene, operands.get())` read the raw operands, which still hold the page. So the page is a root among them, the shape on it is dropped as its descendant, and the boolean group is built over the page node and the other shape, reparenting the page. If instead both shapes are on the selected page, the roots shrink to just the page, and the command answers SelectionRequired even though two shapes are selected. Delete, align, distribute, flip and rotate strip page structure first (`withoutPageStructure` / `operandContent`); this file doesn't.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts
- size: line
- cause: page structure not stripped before rootsAmong
- confidence: likely

## `selectFromLasso` aborts the whole lasso when the adapter lacks `getSelection`, rather than passing to the next behavior
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso.onEnd)
- scenario: a lasso behaviors list `[selectFromLasso(), custom]` on an adapter without `getSelection` (it is optional on `LassoSelectAdapter`). `onEnd` returns `null`, and with first-non-undefined-wins `null` aborts the gesture, so `custom` never runs and the default selection commit doesn't run either. The doc says an adapter it can't use "leaves a real lasso to the next behavior", which the `hitTest*` branch does by returning `undefined`.
- evidence: read
- severity: low
- size: line
- cause: null (abort) returned where undefined (pass) is meant
- confidence: likely

## The lasso polygon drops the release point when it is within vertex spacing of the last vertex
- where: packages/editing/src/actions/lassoSelect/action.ts:152 (onMove) / endLasso
- scenario: the final pointer position (`currentX/currentY`) is drawn in the overlay as the live close-line, but it isn't pushed to `vertices` if it lies within `minVertexSpacing` of the last vertex, and `endLasso` hit-tests `vertices` only. So the committed polygon can differ from the one shown by up to the spacing (2 screen px by default), and a node the drawn outline just reached is missed.
- evidence: read
- severity: low
- size: line
- cause: commit omits the current point the overlay shows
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

<!-- done: 4 findings, files read: 35 -->
