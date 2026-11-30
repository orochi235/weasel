# Findings: editing.actions

No defect I would defend to a fixer survived checking. Candidates checked and dropped:

- `delete.ts` `buildDeleteOps` captures `hostIndex` before any removal. Dropped: the delete op takes that index only as a seed and re-observes the slot when it applies (`packages/core/src/core/ops/delete.ts:29-32,103`).
- `reorder.ts` `reorderPlan` calls `scene.isLocked` without a guard. Dropped: `Scene` declares `isLocked` as required (`packages/core/src/core/scene/types.ts:217`).
- `rotate/action.ts` builds the `createTransformPreview` thunk before `let frame` is declared. Dropped: `createTransformPreview` calls the thunk only later, from `poses()`, `previewIds()` and `previewData()`, never while it is being built.
- `rotate/action.ts`: followers get `begin()` but never an `end()`. Dropped: `TransformFollower` declares only `begin`.
- `clone/action.ts` placement with `parentId` undefined. Dropped: `CloneEnd.copyOps` requires `parentId: string | null`.
- `reorderPlan` reports `Locked` when a reorder only shifts a locked sibling's index. Dropped: ruled in its own doc comment (2026-11-10).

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

<!-- done: 0 findings, files read: 35 -->
