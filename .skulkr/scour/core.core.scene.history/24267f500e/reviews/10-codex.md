# core.core.scene.part1_2

**Frozen SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Defensive correctness across equivalent call paths, with emphasis on direct edits, replay, and editing sessions.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 4 | 4 |

## SCENE-REPLAY-PARTIAL-TREE-WRITE — Failed replay leaves the tree changed

**Severity** High  
**Location** `packages/core/src/core/scene/kitOps.ts:73` and `packages/core/src/core/scene/kitOps.ts:200`

When a recorded add or move reaches a scene that lacks the destination parent, replay throws after changing the tree. The failed add leaves a node in the node map without a tree link. The failed move removes the node from its original sibling list.

Both handlers mutate state before `attach` resolves the destination parent. `nodeStore.ts:48` looks up that parent and throws if it is missing. `opTable.ts:85` logs an op only after its handler returns, so `appliedLog.ts:61` can roll back earlier ops but has no entry for the failed handler’s partial write. This breaks the all-or-nothing replay contract in `historyForm.ts:74`.

## SCENE-REPLAY-LAYER-REMOVE — Replayed layer deletion leaves nodes unrendered

**Severity** High  
**Location** `packages/core/src/core/scene/layerOps.ts:62`

If the receiving scene still has a node on a layer that another scene deletes, replay can remove the layer and leave the node in the document. It then disappears from render order.

The direct `removeLayer` path gathers every node on the layer before removing the layer record (`layerStack.ts:186`). Replay receives only the node removals recorded by the sending scene. The `kit:removeLayer` handler then splices out the record without checking for remaining nodes, and fresh replay bypasses the stale-op guard (`sceneRecording.ts:131`). The render walk skips nodes whose layer has no bucket (`renderOrder.ts:152`).

## SCENE-HISTORY-LAYER-FLOOR — Undo can put a child below its parent

**Severity** Medium  
**Location** `packages/core/src/core/scene/layerOps.ts:74`

Start with an empty layer A below layer B. Move A above B, then add a child on A under a parent on B inside `scene.untracked`. Undoing the layer move puts the child’s layer below its parent’s even though a direct move to that position would throw.

The direct path checks the proposed order against the current tree (`layerStack.ts:206`). The history handler restores the recorded index without checking the current tree. Its stale replay check only verifies that the moved layer still exists (`staleReplay.ts:98`). The layer-major render walk then emits the child before its parent.

## SCENE-SESSION-JOURNAL-SELECTION — Journal undo restores selection in the default session

**Severity** Medium  
**Location** `packages/core/src/core/scene/editingSession.ts:64` and `packages/core/src/core/scene/editingSession.ts:108`

Calling `undo()` on a journal returned by `session.history.beginJournal()` can change the default canvas’s selection while leaving the initiating canvas’s selection unrestored. Calling `session.undo()` with the same journal active restores into the initiating session.

The session wrapper sets the acting session only for the duration of each immediate method call and returns the journal handle directly. A later call to that handle’s `undo()` replays without entering the session wrapper (`sceneJournals.ts:33`). History reads and writes selection through the acting session, which falls back to the default when no session is active (`sessionHost.ts:95`, `sessionHost.ts:111`).

## Files read

- `packages/core/src/core/scene/layoutPass.ts`
- `packages/core/src/core/scene/kitRegistry.ts`
- `packages/core/src/core/scene/kitOps.ts`
- `packages/core/src/core/scene/editingSession.ts`
- `packages/core/src/core/scene/historyForm.ts`
- `packages/core/src/core/scene/frameFixture.ts`
- `packages/core/src/core/scene/historyFacade.ts`
- `packages/core/src/core/scene/inheritedPaint.ts`
- `packages/core/src/core/scene/historyIds.ts`
- `packages/core/src/core/scene/layerStack.ts`
- `packages/core/src/core/scene/layerTypes.ts`
- `packages/core/src/core/scene/layerOps.ts`
- `packages/core/src/core/scene/fieldEdits.ts`
- `packages/core/src/core/scene/fontReads.ts`
- `packages/core/src/core/scene/index.ts`
- `packages/core/src/core/scene/effectivePose.ts`

<!-- done: 4 findings, files read: 16 -->
