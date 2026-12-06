## Stale replay lets `kit:moveLayer` reorder layers so a child paints below its parent
- where: packages/core/src/core/scene/staleReplay.ts:98 (stale, `kit:moveLayer` case)
- scenario: Layers `[A, B]`. The user calls `scene.moveLayer('B', 0)`, which the live check allows because no node on B has a parent on A, so the order becomes `[B, A]`. An untracked edit then adds or reparents a node on A under a parent on B, which is valid in the order `[B, A]`. Undo replays `kit:moveLayer` in reverse, giving `[A, B]`. `stale` only checks that layer B still exists, and `placeLayer` (layerOps.ts:74) applies with no check, so the child on A now sits below its parent on B. This is the invariant that `assertOrderKeepsChildrenAbove` (layerStack.ts:121) and the `fits` checks guard for every other op in this file. It should be skipped as stale, the way `kit:setLayer` and `kit:move` are when they would break the invariant.
- evidence: read (staleReplay.ts, layerOps.ts `kit:moveLayer`, layerStack.ts `moveLayer`)
- severity: medium
- fix: packages/core/src/core/scene/staleReplay.ts
- size: function
- cause: the layer-order invariant is not checked for `moveLayer` on replay
- confidence: sure

## `keepLegal` after `loadState` shrinks an `EditingSession`'s selection without telling its subscribers
- where: packages/core/src/core/scene/sessionHost.ts:122 (keepLegal)
- scenario: An `EditingSession` has `['a']` selected. `scene.loadState(json)` loads a document with no node `a` (scene.ts:234). `keepLegal` calls `selection.replace(legal(...))`, so the session's selection becomes `[]` without emitting and without bumping `changes()`. Only the scene's own notifier fires (scene.ts:235). A component subscribed to the session's selection, or keyed on `changes()`, keeps showing `a` as selected. Every other path that changes the selection outside an edit goes through `set`, which announces. When `keepLegal` changes a selection it should announce, at least for the opened sessions.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sessionHost.ts, packages/core/src/core/scene/sceneSelection.ts
- size: function
- cause: `replace` is used where the change needs announcing
- confidence: likely

## Files read
packages/core/src/core/scene/sceneSelection.ts
packages/core/src/core/scene/sceneState.ts
packages/core/src/core/scene/sceneTouches.ts
packages/core/src/core/scene/scrollOffsets.ts
packages/core/src/core/scene/serialization.ts
packages/core/src/core/scene/serializedTypes.ts
packages/core/src/core/scene/sessionHost.ts
packages/core/src/core/scene/snapshotShape.ts
packages/core/src/core/scene/snapshotShapeError.ts
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 2 findings, files read: 12 -->
