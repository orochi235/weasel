# Findings: core.core.scene.part3_1

## `foldable` refuses to load a node whose container is an envelope group, though no fold reads that container's pose
- where: packages/core/src/core/scene/rigidFoldable.ts:22 (foldable)
- scenario: a scene with no `composition` and non-rect poses (e.g. `{ cx, cy, r }`) whose user groups two nodes (Cmd+G makes an envelope: `dependsOn: 'children'` plus a kit `derivePose`). `definesFrame` (effectivePose.ts:370) says an envelope defines no frame, so the children's poses are never composed with it and nothing reads NaN at runtime. Save with `toJSON` and reload with `loadScene` / `scene.loadState`: `foldable` sees a child with a non-rect pose and a parent whose pose is not a rect, and throws "is in a container, and its pose is not a rect…". The scene accepted the document but cannot reload its own save. It should skip specs whose parent is an envelope (`!definesFrame(parentSpec)`), as the composition does.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/rigidFoldable.ts
- size: function
- cause: check ignores definesFrame
- confidence: likely

## A journal whose `cancel` throws stays in `opened` forever, so `loadState` is refused for the rest of the session
- where: packages/core/src/core/scene/sceneJournals.ts:59 (wrapJournal cancel)
- scenario: `scene.history.beginJournal(...)`, apply ops, then `cancel()` where one inverse op throws while replaying (`replay` reverts it atomically and rethrows). `open.close(wrapped)` comes after `replay(...)` and is skipped, so the wrapper stays in `opened`. `anyJournalOpen()` (historyFacade.ts:197, `opened().length > 0`) stays true, and `scene.loadState` throws "cannot loadState while a journal is open" from then on, even if the engine has dropped the journal. Close in a `finally`, or close only once the engine reports the journal inactive.
- evidence: read
- severity: low
- size: line
- cause: close not in finally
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
