# editing.actions — blind review findings

## Pathfinder operations stay enabled over a locked operand, unlike every sibling command
- where: packages/editing/src/actions/pathfinder/action.tsx:84 (makePathfinderAction `enabled`)
- scenario: select two shapes, one of them locked (own flag, a locked group or a locked layer), and open the Pathfinder panel or press Alt+P U. `enabled` answers `true` because it only counts operands, so the button is live and the hold preview shows. `run` calls `applyBooleanOp`, whose `commitPieces` removes the operands. The scene's lock guard (`core/scene/lockGuard.ts:54`) refuses to remove a locked node, so the commit either throws or reverts and nothing reports why. Delete, Cut, Group, Make Boolean Group, Flip, Align, Distribute, Swap, Rotate and Transform Again all answer `ActionDisabledReason.Locked` here (ruled 2026-11-09). Pathfinder should answer it too.
- evidence: read (enabled/run path and lock guard read; `booleans/` has no lock check; not run)
- severity: medium
- fix: packages/editing/src/actions/pathfinder/action.tsx, packages/editing/src/booleans/booleans.ts
- size: function
- cause: missing lock answer in enabled
- confidence: likely

## A clone behavior that claims the drag with no ops reports a commit
- where: packages/editing/src/actions/clone/action.ts:161 (commitClone)
- scenario: a clone behavior's `onEnd` returns `[]` to claim the release without writing anything (for example, a drop it decides to swallow). `commitClone` returns `{ committed: true, repeat: null }` with no ops applied. `onEnd` then calls `forgetTransform(scene)`, wiping the last transform recorded for Transform Again even though the document did not change, and `runBehaviorSettled(..., true)` tells every behavior that a commit happened. Rotate's commit path (`commitRunOps`) and the default path (`ops.length > 0 && apply(ops)`) both treat an empty batch as no commit.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/clone/action.ts
- size: line
- cause: empty batch counted as a commit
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
