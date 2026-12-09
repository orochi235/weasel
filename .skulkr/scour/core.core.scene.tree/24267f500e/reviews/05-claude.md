# Findings: core.core.scene.part3_3

No defect I would defend to a fixer survived tracing. What I checked and ruled out:

- `treeEdits.move` / `reorder`: `staysPut` and the recorded `toIndex` agree with `nodeStore.attach` (`slotIndex` clamps after the detach), so a same-parent move past the end appends and undo restores `fromIndex`. A NaN index goes to the front, as `docs/unruled.md` rules.
- `removeSnapshot`: `detached` is sorted ascending by index, so `kit:remove`'s revert re-attaches each node at its original slot. Nodes under a removed parent come back through the cloned `children`.
- `treeReads.incarnation`: `kit:add` apply and `kit:remove` revert both build fresh node objects, so each re-entry gets a new token, as documented.
- `touchJournal`: the bounds checks (`floor`, `seq - token > capacity`) never read an overwritten slot, and the slot a `reset` writes is never read.
- `useEditingSession`: a session created and then discarded during render does not leak, because `sessionHost.open` holds states by `WeakRef`.
- `worldSave`: `localizeWorldPoses` / `worldPosesOf` treat a parent missing from the specs the same way. `localizeInScene` reaches every scene ancestor of every spec, and `scenePoseAdapter` reads document poses, not previews.
- `unitScopes`: `scopesOf` returns the root first, so `slice(1)` in `sceneDeclaredScopes` is correct. `magnificationOf` multiplies `drawnAt ?? 1`.
- `trivialScene` / `useScene`: `createScene` routes the trivial form through `trivialSceneOptions`, and `useScene` reads `subscribe` from the raw options.
- `strategyView`, `unionOfChildren`, `treeOrder`, `treeShape`, `makeScene`, `types.ts`, `useSceneOptions.ts`: the doc claims match the code paths I followed.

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
