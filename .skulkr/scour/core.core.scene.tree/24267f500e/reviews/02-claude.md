# Findings: core.core.scene.part3_3

No defects I would defend to the fixer. Traced and cleared:

- `treeEdits.ts` `move`/`reorder`: `staysPut` and `slotIndex` agree with `kit:move`'s detach-then-attach (`kitOps.ts:70`), so a past-the-end same-parent index works and the no-op check matches.
- `removeSnapshot` sorts `detached` by index across parents. Ascending reattach restores each parent's order, and `kit:remove`'s revert clones every node, so `incarnation` tokens are fresh on each undo.
- `touchJournal.ts`: the bounds (`floor`, `seq - token > capacity`) and the `reset` sentinel slot are consistent.
- `worldSave.ts`: `composeWorldPose` guards against cycles, and so does `frameOf`. The scroll `childFrame` is view-side only, so localizing against the stored world pose is correct.
- `useEditingSession.ts`: sessions are held weakly (`editingSession.ts:92`), so a discarded render's session does not leak.

## Files read
packages/core/src/core/scene/strategyView.ts
packages/core/src/core/scene/testing/makeScene.ts
packages/core/src/core/scene/touchJournal.ts
packages/core/src/core/scene/treeEdits.ts
packages/core/src/core/scene/treeOrder.ts
packages/core/src/core/scene/treeReads.ts
packages/core/src/core/scene/treeShape.ts
packages/core/src/core/scene/trivialScene.ts
packages/core/src/core/scene/types.ts
packages/core/src/core/scene/unionOfChildren.ts
packages/core/src/core/scene/unitScopes.ts
packages/core/src/core/scene/useEditingSession.ts
packages/core/src/core/scene/useScene.ts
packages/core/src/core/scene/useSceneOptions.ts
packages/core/src/core/scene/worldSave.ts

<!-- done: 0 findings, files read: 15 -->
