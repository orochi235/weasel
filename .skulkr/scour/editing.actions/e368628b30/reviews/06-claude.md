# Findings: editing.actions

## Alt-drag clone copies page structure: the operands go to `copyOps` without `withoutPageStructure`
- where: packages/editing/src/actions/clone/action.ts:200 (cloneAction.start)
- scenario: a selection holding a page (or the page run) plus a shape, Alt-dragged → `ids = selection.get()` feeds `translateTargets`, `rootsAmong` and `copyOps` unfiltered, so the commit inserts a copy of the page node as an ordinary node, outside the page API. Every sibling command in this area (align, distribute, flip, rotate, delete, swap via `operandContent`, transform again) drops page structure first; clone should too.
- evidence: read (translateTargets in packages/core/src/interactions/actions/selectionSubtree.ts:119 does no page filtering)
- severity: medium
- size: line
- cause: missing withoutPageStructure filter
- confidence: likely

## Reorder moves pages: `reorderSelection`/`reorderPlan` don't drop page structure
- where: packages/editing/src/actions/reorder/reorder.ts:33 (reorderSelection), :52 (reorderPlan)
- scenario: a page selected, Cmd+] → `ids` includes the page id, `reorderPlan` reports `'moves'` and `ops.reorder` rewrites the page run's child order, so the page order changes through the stacking command rather than the page API. Delete's doc in this same area says page structure is handled only through the page API, and the other selection commands filter it with `withoutPageStructure`; the reorder's `enabled` also answers `true` for a selection of only a page.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/reorder/reorder.ts
- size: line
- cause: missing withoutPageStructure filter
- confidence: likely

## Lasso commit drops the stretch from the last recorded vertex to the release point
- where: packages/editing/src/actions/lassoSelect/action.ts:206 (endLasso)
- scenario: the last move lands within `minVertexSpacing` of the previous vertex (always the case at a slow release, and up to `minVertexSpacing` screen px otherwise; much more with a host-set large spacing) → `currentX/Y` is drawn in the overlay's close line but never appended to `vertices`, so `hitTestPolygon` tests a polygon smaller than the one the user saw, and `isTinyLasso` can call a three-sample drag a click. The release point should be pushed before testing.
- evidence: read
- severity: low
- size: line
- cause: throttled vertex never flushed at commit
- confidence: likely

## A rotate behavior returning only `pose` turns the selection to angle 0 when the descriptor has no `getRotation`
- where: packages/editing/src/actions/rotate/frame.ts:71 (shapeDelta)
- scenario: a `RotateBehavior.onMove` returns `{ pose }` (no `rotation`) over a descriptor without `getRotation` (optional on `PoseDescriptor`; `withRotation` is all rotate requires) → `rotation = … ?? 0`, so `delta = -originRotation` and every node snaps back to unrotated instead of keeping the proposed rotation. Falling back to `proposed.rotation` (or leaving delta unchanged) is what the behavior meant.
- evidence: read
- severity: low
- size: line
- cause: wrong fallback for missing getRotation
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

<!-- done: 4 findings, files read: 35 -->
