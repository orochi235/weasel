# Findings: editing.actions

## A clone whose behavior answers an empty batch reports a commit and forgets the recorded transform
- where: packages/editing/src/actions/clone/action.ts:149 (commitClone)
- scenario: a clone behavior's `onEnd` returns `[]` (handled, nothing to write) → `commitClone` returns `{ committed: true }` without applying anything, so `onEnd` runs `forgetTransform(scene)`, wiping Transform Again's memory of the last move/rotate, and `runBehaviorSettled(..., true)` tells behaviors a commit landed. Nothing reached the document, so the memory should stay and settle should get `false`.
- evidence: read
- severity: low
- size: line
- cause: empty answer counted as committed
- confidence: likely

## A clone committed through the consumer `applyOps` hook always counts as committed
- where: packages/editing/src/actions/clone/action.ts:141 (commitClone, `apply`)
- scenario: a host routes commits through `applyOps` and its scene refuses the batch (a container that refuses the copies) → `apply` returns `true` anyway, so `recordTransform` records a duplicate offset for copies that do not exist, and the next Cmd+D repeats it on the old selection. On the `scene.applyBatch` path, the refusal is reported and nothing is recorded.
- evidence: read
- severity: low
- size: function
- cause: applyOps result not observable, assumed success
- confidence: likely

## `selectFromLasso` aborts the whole lasso when the adapter has no `getSelection`, against its own contract
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso onEnd)
- scenario: a host puts `selectFromLasso` before another behavior over an adapter without `getSelection` → `onEnd` returns `null`, which `reduceBehaviorEnd` treats as an abort, so later behaviors never run and the lasso does nothing. The docstring says an adapter it cannot use "leaves a real lasso to the next behavior", which means returning `undefined`, as the no-hit-test branch below does.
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

<!-- done: 3 findings, files read: 35 -->
