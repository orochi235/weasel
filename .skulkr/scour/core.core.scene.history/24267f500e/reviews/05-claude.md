## Scene undo/redo through an accessor-supplied journal skips `replay()` and `notify()`
- where: packages/core/src/core/scene/historyFacade.ts:112 (methods.undo / methods.redo)
- scenario: a consumer installs `setActiveJournalAccessor(() => j)` with a journal it opened on its own history (not through `scene.history.beginJournal`). `env.activeJournal()` (outerOps.ts:114) then returns that raw journal, and `scene.undo()` calls `j.undo()` directly. A journal opened through `scene.history` comes back wrapped, and its `undo` runs inside `replay(...)` and then calls `notify()` (sceneJournals.ts:33). The raw one gets neither. So the ops it reverts go back through scene mutation with recording still on. Those writes are recorded again, into the same active journal, during its own undo, and subscribers are not notified once for the step. The engine path (`step`) does both, and outerOps.apply drives the same accessor journal inside `env.driving(...)`, so apply and undo treat that journal differently.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts
- size: function
- cause: journal branch bypasses the step wrapper
- confidence: likely

## `idsNamedBy` throws on a malformed removal payload after a best-effort restore has replaced the stacks
- where: packages/core/src/core/scene/historyIds.ts:17 (idsNamedBy)
- scenario: `restoreHistory(snapshot, { recovery: 'best-effort' })` receives a snapshot in which a `kit:remove` op has `nodes: [null]`, or `nodes` is a non-iterable object. `engine.restore` rebuilds the stacks without reading kit payloads. Then `idsNamedBy(engine.serialize())` evaluates `n.id` on `null`, or spreads a non-iterable, and throws a TypeError. The history has already been replaced, `notify()` never runs, and best-effort recovery throws where it should have tolerated the bad entry.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/historyIds.ts
- size: line
- cause: unchecked payload shape
- confidence: likely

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

<!-- done: 2 findings, files read: 15 -->
