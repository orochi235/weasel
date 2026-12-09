# Findings: core.core.scene.part3_3

No defect I would defend to a fixer survived tracing. Checked and cleared (read):

- `treeEdits.ts` `staysPut` against `kit:move` (detach then attach at `toIndex`, `kitOps.ts:70`): the clamp to `last` in `staysPut` and to `length` in the recorded `toIndex` place the node identically; `move` within the same parent passes `parent === from`, which `noteArrival`/`noteDeparture` ignore (`arrivalWindow.ts:174,180`).
- `removeSnapshot` sorts `detached` by index across parents; each parent's entries stay ascending, so restore order holds.
- `touchJournal.ts`: capacity bound (`seq - token > capacity`), `reset` past the current token, and zeroed `hows` slot all hold.
- `worldPosesOf` relies on `composeWorldPose`, which is cycle-safe (`composeFrame.ts:89-97`); `localizeWorldPoses` guards its own walk.
- `trivialSceneOptions` passing explicit `undefined` for `historyLimit`/`generateId`: `createScene` reads them with `??` (`scene.ts:160`).
- `useEditingSession` sessions are held weakly by the scene (`editingSession.ts:90-116`), so render-time creation leaks nothing.
- `treeReads.ts` incarnation keyed by node object: no edit path replaces a stored node object (`grep` for `.set(id, {...`).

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
