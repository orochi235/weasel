# Findings: core.core.scene.part3_3

No defects found that I would defend to a fixer. Traced and cleared:

- `treeEdits.move` / `reorder`: same-parent `toIndex` is taken against the pre-removal length, but `nodeStore.attach` re-clamps with `slotIndex` after `detach`, and `staysPut` uses the matching post-removal bound, so elision and placement agree.
- `addPayload` passes `spec.id` (possibly undefined) to `assertSubtreeLayer`; it is only used in the error message (`'<new>'`).
- `useEditingSession`: sessions are held by `WeakRef` in `sessionHost.open`, so a session discarded by a re-render or StrictMode does not leak.
- `touchJournal.reset`/`since`: floor and capacity bounds return `'unknown'` correctly across wraparound and reset.
- `trivialSceneOptions` passing `historyLimit: undefined`: `sceneRecording` drops undefined.
- `localizeInScene` / `localizeWorldPoses`: chains through derived-pose containers already in the scene are walked to the frame above.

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
