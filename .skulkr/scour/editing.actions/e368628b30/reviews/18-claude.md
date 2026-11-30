# Findings: editing.actions

## Cut bypasses a consumer's Delete commit override and deletes from the scene directly
- where: packages/editing/src/actions/clipboard/action.ts:59 (clipboardCutAction.invoker.run)
- scenario: a canvas that registers `createDeleteAction({ commit })` so removal goes through its own path (diagram's `createReportDeleteAction`, which reports the removal to the data owner instead of mutating the scene; labkit's LensOverlay; the sequence delete) and also registers the `edit` preset (`presets/edit.ts:58`). Cmd+X calls `commitDeleteToScene` straight away, so the nodes are removed from the scene and the consumer's `commit` never runs. On a data-driven diagram the data is never told, and the scene drifts from it. Cut's doc says it performs "the same batched delete `deleteAction` performs", but the delete the canvas actually registered is answered a second, different way.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clipboard/action.ts, packages/editing/src/actions/delete/delete.ts
- size: function
- cause: Cut hard-wires the default delete commit
- confidence: likely

## Copy and Cut show as enabled when no `clipboard` dep is wired, then do nothing
- where: packages/editing/src/actions/clipboard/action.ts:34 (clipboardCopyAction.enabled), :62 (clipboardCutAction.enabled)
- scenario: a host without a clipboard dep, with a selection. `enabled` is `requiresOperands` / `deleteEnabled`, and neither reads `deps.clipboard`. So the Copy and Cut menu items and buttons show as enabled, but `run` returns early (`deps.clipboard?.copy()`, or `if (!deps.clipboard …) return`). Paste does check its dep (`clipboard && !clipboard.isEmpty()`), so the three actions answer "is the clipboard here?" two different ways.
- evidence: read
- severity: low
- size: line
- cause: enabled gate omits the dep the run needs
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

<!-- done: 2 findings, files read: 35 -->
