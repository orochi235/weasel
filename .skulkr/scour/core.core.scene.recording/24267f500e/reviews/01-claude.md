## `loadState` localizes a save under `opts.composition` but the scene folds and checks it under its own
- where: packages/core/src/core/scene/scene.ts:225 (buildScene → loadState)
- scenario: a scene built with composition C (or none, so RIGID) gets `scene.loadState(json, { composition: D })`, which the `opts` type (`SpecsFromSerializedOptions`) accepts. `{ composition: scene.composition, ...opts }` lets D win in `specsFromSerialized`, so a version 1–2 save's world poses are localized under D. But `foldable(…, options.composition)` checks against the scene's own composition, and the scene then folds those local poses with C. Nodes land at positions that differ from the save. If the scene has no composition and D is given, `foldable` throws "Pass the composition" even though the caller did pass one. An explicit `{ composition: undefined }` in `opts` also overrides `scene.composition` and localizes under RIGID. The doc on `loadState` says `opts` is read "under the scene's composition", so the scene's composition should win: spread `opts` first, or strip its `composition`.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/scene.ts
- size: line
- cause: spread order lets opts override scene composition
- confidence: likely

## `loadState` narrows every session's selection silently, so an opened session's selection subscribers never hear the change
- where: packages/core/src/core/scene/scene.ts:234 (loadState → sessions.keepLegal)
- scenario: a second view opens a session with `sessions.open()` and selects node `a`. Then `scene.loadState(json)` loads a snapshot without `a`. `keepLegal` calls `selection.replace(legal(get()))` on every session. `replace` neither counts a change nor emits, so that session's `selection.subscribe` listeners are never called, and a `useSyncExternalStore` over that selection keeps showing `a` selected until something else re-renders it. The scene's `notifier.notify()` reaches only scene subscribers; an opened session's selection is not wired to the notifier (sessionHost.ts:106). It should go through `set`, or emit when the ids change.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sessionHost.ts
- size: line
- cause: replace used where an announced set is needed
- confidence: likely

## Files read
packages/core/src/core/scene/renderOrder.ts
packages/core/src/core/scene/renderRank.ts
packages/core/src/core/scene/rigidFoldable.ts
packages/core/src/core/scene/sameValue.ts
packages/core/src/core/scene/scene.ts
packages/core/src/core/scene/sceneChanges.ts
packages/core/src/core/scene/sceneEdits.ts
packages/core/src/core/scene/sceneJournals.ts
packages/core/src/core/scene/sceneMutators.ts
packages/core/src/core/scene/scenePoseAdapter.ts
packages/core/src/core/scene/sceneRecording.ts
packages/core/src/core/scene/sceneRegistry.ts
packages/core/src/core/scene/sceneReplay.ts

<!-- done: 2 findings, files read: 13 -->
