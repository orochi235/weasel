## A journal opened through an editing session's `history` records and restores the document's selection, not the session's
- where: packages/core/src/core/scene/editingSession.ts:103 (createEditingSession / wrapped)
- scenario: `wrapped(doc.history, run)` runs only the facade's own methods under `host.actingAs(state, …)`. `session.history.beginJournal(opts)` returns the scene's wrapped `Journal` (sceneJournals.ts `wrapJournal`), and its later `applyOps`, `undo`, `redo`, `cancel` and `commit` calls run outside `actingAs`, so `host.acting()` is the scene's own session. A mode machine given the session's `history` dep (the documented "handle a mode machine opens journals against") then records the document's selection on each journal entry and an undo inside the journal restores selection into the document's session, not the one the user is editing in. Expected: as the interface doc says, "An edit made through a session records that session's selection on its history entry, and an undo or redo made through one restores the selection into it."
- evidence: read (sessionHost.ts `acting: () => current ?? own`; sceneJournals.ts wrapJournal methods call env directly)
- severity: medium
- fix: packages/core/src/core/scene/editingSession.ts
- size: function
- cause: handles returned by wrapped methods escape the acting wrapper
- confidence: likely

## `idsNamedBy` throws on a removal op whose `nodes` holds a non-object, after the engine has already replaced the stacks
- where: packages/core/src/core/scene/historyIds.ts:16 (idsNamedBy)
- scenario: `restoreHistory(snapshot, { recovery: 'best-effort' })` with a `kit:remove` (or its revert) whose `args.nodes` is `[null]` or a non-iterable object (a hand-edited or corrupted snapshot). `engine.restore` succeeds first (historyFacade.ts:150), then `idsNamedBy(engine.serialize())` throws a TypeError on `n.id` / `for…of`. The history is now replaced, `named` is stale and `notify()` never runs, so subscribers miss the change and a best-effort restore that promised to report rather than throw throws. Expected: skip entries that are not objects, as the `args` check above already does.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/historyIds.ts
- size: line
- cause: unguarded element access in an untrusted payload
- confidence: likely

## `kit:removeLayer` revert inserts a layer without the duplicate-id check `kit:addLayer` has
- where: packages/core/src/core/scene/layerOps.ts:63 (kit:removeLayer revert)
- scenario: `scene.replay` of another scene's undo (`revert:kit:removeLayer`) onto a scene that already holds a layer with that id (diverged scenes). `kit:addLayer` apply throws "duplicate layer id" so the replay fails whole, but this path splices a second record with the same id; `rebuildLayerIndex` then maps the id to the later index only, and the earlier record becomes unreachable by id while still drawn in order. Expected: throw as `kit:addLayer` does, so `replay` rolls back and reports divergence (historyForm.ts `SceneReplay` doc).
- evidence: read
- severity: low
- size: line
- cause: one of two insert paths skips the duplicate check
- confidence: sure

## Files read
packages/core/src/core/scene/editingSession.ts
packages/core/src/core/scene/effectivePose.ts
packages/core/src/core/scene/fieldEdits.ts
packages/core/src/core/scene/fontReads.ts
packages/core/src/core/scene/frameFixture.ts
packages/core/src/core/scene/historyFacade.ts
packages/core/src/core/scene/historyForm.ts
packages/core/src/core/scene/historyIds.ts
packages/core/src/core/scene/index.ts
packages/core/src/core/scene/inheritedPaint.ts
packages/core/src/core/scene/kitOps.ts
packages/core/src/core/scene/kitRegistry.ts
packages/core/src/core/scene/layerOps.ts
packages/core/src/core/scene/layerStack.ts
packages/core/src/core/scene/layerTypes.ts

<!-- done: 3 findings, files read: 15 -->
