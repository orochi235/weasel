# Findings: core.core.scene.part3_1

## A journal begun inside an accessor-supplied journal stays "open" after that outer journal closes, so `loadState` refuses forever
- where: packages/core/src/core/scene/sceneJournals.ts:97 (createSceneJournals `open.close`) and :112 (`begin`)
- scenario: a consumer sets `setActiveJournalAccessor(() => modeJournal)` (or `getActiveJournal`) returning a journal the scene did not open, then calls `scene.history.beginJournal(...)`. `begin` records the unwrapped accessor journal as the parent. When the consumer cancels or commits `modeJournal` directly (Escape out of the mode while the inner edit session is still open), nothing calls `open.close`, because only wrappers made here close their descendants. The inner wrapper stays in `opened`, so `anyJournalOpen()` (and `SceneRecording.journalOpen()`) stays true and every later `scene.loadState` throws "cannot loadState while a journal is open", with no journal left to commit or cancel that would clear it. For a parent opened through `scene.history.beginJournal`, the same sequence closes the child (the comment at :96 says this is the rule), so the same question is answered two ways depending on who opened the parent.
- evidence: read (sceneJournals.ts, historyFacade.ts:197 `anyJournalOpen`, outerOps.ts:114 `activeJournal`, scene.ts:130 `refuseLoadMidEdit`); not run
- severity: low
- fix: packages/core/src/core/scene/sceneJournals.ts
- size: function
- cause: closure tracked only for parents wrapped here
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
