## Pathfinder actions are enabled and run over a locked operand, against the locked ruling every sibling command follows
- where: packages/editing/src/actions/pathfinder/action.tsx:86 (makePathfinderAction `enabled` / `run`)
- scenario: select two shapes, one locked (own flag or locked layer), press Unite. `enabled` checks only the selection size and `countOperands`, so it answers `true`. `run` calls `applyBooleanOp`, which plans and commits a batch deleting both operands (booleans.ts has no lock check), and the scene's lock guard then refuses it or throws. It should be disabled with `ActionDisabledReason.Locked` and write nothing, as Delete, Cut, Group, paint and `pathfinder.booleanGroup` (`booleanGroupOps(...).locked`) are (unruled.md, 2026-11-09 / 2026-11-22).
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/pathfinder/action.tsx, packages/editing/src/booleans/booleans.ts
- size: function
- cause: missing lock gate
- confidence: likely

## Pathfinder `enabled` answers true where `run` would change nothing
- where: packages/editing/src/actions/pathfinder/action.tsx:86 (makePathfinderAction `enabled`)
- scenario: select two disjoint shapes and open the Intersect, Crop or Subtract menu item. `enabled` counts two operands and answers `true`, but `run` gets `{ kind: 'noop', reason: 'empty-result' }` from `planBooleanOp` and does nothing. The 2026-11-10 ruling says an edit action that would change nothing is `NotApplicable`, and that its `enabled` asks the question its `run` answers. `countOperands` also resolves with `strokes: 'ignore'` where `run` uses `PATHFINDER_STROKES` (`'unfilled'`), so the two can disagree about which nodes count.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/pathfinder/action.tsx, packages/editing/src/booleans/booleans.ts
- size: function
- cause: enabled asks a different question than run
- confidence: likely

## `selectFromLasso` aborts the whole lasso when the adapter has no `getSelection`, which contradicts its own doc
- where: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso `onEnd`)
- scenario: `useLassoTool({ behaviors: [selectFromLasso(), other] })` over an adapter with no `getSelection`. `onEnd` returns `null`, and `reduceBehaviorEnd` reads that as an abort, so `other` and the default commit never run. The doc says an adapter the behavior can't serve "leaves a real lasso to the next behavior", and the no-hit-test branch below it already returns `undefined` for that reason.
- evidence: read
- severity: low
- size: line
- cause: null where undefined meant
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
