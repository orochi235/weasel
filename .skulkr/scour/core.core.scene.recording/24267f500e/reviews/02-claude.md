## A journal opened on `scene.history` inside an accessor-supplied journal stays in `opened` forever once that outer journal closes, so `loadState` refuses for the life of the scene
- where: packages/core/src/core/scene/sceneJournals.ts:107 (createSceneJournals.begin)
- scenario: a consumer installs `scene.setActiveJournalAccessor(() => modeJournal)`, where `modeJournal` is a raw journal it opened itself, not through `scene.history`. Inside it, code calls `scene.history.beginJournal(...)`. `begin` reads `env.activeJournal()` (outerOps: `openJournal() ?? accessor()`), gets the raw `modeJournal`, and wraps the child with `parents.set(child, modeJournal)`. The owner then calls `modeJournal.cancel()` (or commits it after the child commits through the raw engine). The raw cancel closes the nested child as `Journal.cancel` promises, but nothing calls `open.close` for the wrapper: `close` runs only from a *wrapped* journal's commit/cancel, and `modeJournal` is not one. So `opened` keeps the dead child. `anyJournalOpen()` (`opened().length > 0`) stays true, `SceneRecording.journalOpen()` stays true, and every later `scene.loadState` throws "cannot loadState while a journal is open" though no journal is open. It should drop a wrapper when its raw journal closes, by whatever path.
- evidence: read (sceneJournals.ts `open.close` call sites, historyFacade.ts:197 `anyJournalOpen`, outerOps.ts:114, sceneRecording.ts `journalOpen`, scene.ts `refuseLoadMidEdit`)
- severity: medium
- fix: packages/core/src/core/scene/sceneJournals.ts
- size: function
- cause: `opened` pruned only through the wrapper's own commit/cancel, never when the raw journal closes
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

<!-- done: 1 findings, files read: 13 -->
