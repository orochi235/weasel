# `core.core.scene.part3_2`

**Revision** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Agreement between user-facing contracts and actual behavior. Static source review. All 12 listed files matched the frozen revision.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 3 | 3 |

## SCENE-P3-001 — Undo can move a child’s layer below its parent’s layer

**Location** `packages/core/src/core/scene/staleReplay.ts:98`  
**Severity** Medium

**Behavior.** With layers ordered A, B, move B below A. Then use `untracked()` to add a parent on B and a child on A. Both edits are legal when made. Undoing the layer move puts A below B, so the child now renders below its parent. A later attempt to load a snapshot of that scene can fail on the invalid parent-child layer order.

**Evidence.** `layerStack.ts:206` checks the proposed order before recording a layer move. The replay guard at `staleReplay.ts:98` checks only whether the moved layer still exists. `layerOps.ts:80` replays the stored index directly, and snapshot construction enforces the parent-child layer rule in `treeEdits.ts:95`.

## SCENE-P3-002 — A failed edit can clear selection in another session

**Location** `packages/core/src/core/scene/sessionHost.ts:116`  
**Severity** Medium

**Behavior.** Select a node in a second editing session. From the default session, remove that node in a batch that then throws. The batch restores the node, but the second session still shows it as deselected.

**Evidence.** `kitOps.ts:255` narrows selection during removal, and `sessionHost.ts:116` immediately applies that change to every session. Rollback restores the node and calls `setSelection` with the saved selection at `appliedLog.ts:73`. The rollback selection is wired through `sceneRecording.ts:109` to `sessionHost.ts:111–115`, which reads and restores only the acting session.

## SCENE-P3-003 — A malformed page field can load and then crash the page list

**Location** `packages/core/src/core/scene/snapshotShape.ts:98`  
**Severity** Medium

**Behavior.** A snapshot with `page: null` on a child of a valid page run can load successfully. Reading the loaded scene’s page list then throws a `TypeError` instead of the loader reporting a `SnapshotShapeError` for that node.

**Evidence.** `nodeShapeFault` checks `pageRun` but leaves `page` unchecked. `serialization.ts:192` passes the field through `statedFields.ts:35`, which copies any value other than `undefined`. `pageNodes.ts:113` counts the resulting `null` field as a page, then `pageNodes.ts:120` destructures it when building the page list.

## Files read

- `packages/core/src/core/scene/statedFields.ts`
- `packages/core/src/core/scene/sceneState.ts`
- `packages/core/src/core/scene/sessionHost.ts`
- `packages/core/src/core/scene/snapshotShapeError.ts`
- `packages/core/src/core/scene/serialization.ts`
- `packages/core/src/core/scene/stackIndex.ts`
- `packages/core/src/core/scene/sceneSelection.ts`
- `packages/core/src/core/scene/serializedTypes.ts`
- `packages/core/src/core/scene/sceneTouches.ts`
- `packages/core/src/core/scene/scrollOffsets.ts`
- `packages/core/src/core/scene/snapshotShape.ts`
- `packages/core/src/core/scene/staleReplay.ts`

<!-- done: 3 findings, files read: 12 -->
