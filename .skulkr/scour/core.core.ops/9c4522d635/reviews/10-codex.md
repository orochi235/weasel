# core.core.ops

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Independent defensive review of ownership handoffs and cleanup

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 2 | 2 |

## CORE-OPS-001 — A rejected reorder leaves earlier sibling groups reordered

**Severity** Medium  
**Location** `packages/core/src/core/ops/reorder/index.ts:85`

**Behavior.** A reorder spanning multiple parents can change paint order and then throw. When run through standalone history, the partial change has no undo entry.

**Evidence.** `createPartitionedReorderOp` writes each parent’s order before attempting the next parent. It saves the snapshots to the op only after every write succeeds and has no rollback around those writes. A later write can fail when the scene adapter calls `scene.reorder` on a locked sibling. History’s `applyAllOrNothing` unwinds only ops whose `apply` returned, so it skips the failing reorder op and leaves the earlier parent changed.

## CORE-OPS-002 — Inspecting an arrange op writes to the live scene

**Severity** High  
**Location** `packages/core/src/core/ops/writtenBy.ts:34`

**Behavior.** Passing an arrange op with recorded placements to `writtenBy` can move nodes in the live document during inspection. The returned map also omits those pose changes.

**Evidence.** The recorder spreads `sceneMutators(sc)` and overrides `setPose`, but inherits the live `setLayoutPose`. `createArrangeOp` prefers `setLayoutPose` when present, so applying even a registry-rebuilt copy sends each placement to the live scene’s layout writer and bypasses the map. `writtenBy` feeds transform preview and lock checks, where callers use it to inspect proposed operations before committing them.

## Files read

- `packages/core/src/core/ops/reorder/setChildOrder.ts`
- `packages/core/src/core/ops/setLayer.ts`
- `packages/core/src/core/ops/alreadyHolds.ts`
- `packages/core/src/core/ops/setData.ts`
- `packages/core/src/core/ops/setDependsOn.ts`
- `packages/core/src/core/ops/createHistory.ts`
- `packages/core/src/core/ops/registry.ts`
- `packages/core/src/core/ops/delete.ts`
- `packages/core/src/core/ops/reorder/algorithms.ts`
- `packages/core/src/core/ops/index.ts`
- `packages/core/src/core/ops/create.ts`
- `packages/core/src/core/ops/types.ts`
- `packages/core/src/core/ops/setText.ts`
- `packages/core/src/core/ops/nodeFlags.ts`
- `packages/core/src/core/ops/writtenBy.ts`
- `packages/core/src/core/ops/arrange.ts`
- `packages/core/src/core/ops/setPose.ts`
- `packages/core/src/core/ops/reparent.ts`
- `packages/core/src/core/ops/setPath.ts`
- `packages/core/src/core/ops/nodeOps.ts`
- `packages/core/src/core/ops/select.ts`
- `packages/core/src/core/ops/reorder/index.ts`
- `packages/core/src/core/ops/slot.ts`
- `packages/core/src/core/ops/setLayout.ts`

<!-- done: 2 findings, files read: 24 -->
