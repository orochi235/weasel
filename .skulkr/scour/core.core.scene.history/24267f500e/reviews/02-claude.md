## Undo/redo on a journal from `setActiveJournalAccessor` that was not opened through `scene.history` runs without `replay` or `notify`
- where: packages/core/src/core/scene/historyFacade.ts:112 (methods.undo / methods.redo)
- scenario: a caller opens a journal on some other `History`, or on the raw engine, and installs it with `scene.setActiveJournalAccessor(() => journal)`. `env.activeJournal()` hands that raw journal back, and `scene.undo()` calls `j.undo()` directly. The engine path goes through `step()`, which wraps the undo in `replay` and calls `notify()`. This path does neither, so the replayed kit ops run with scene-side recording still armed and subscribers never hear the change. A journal opened through `scene.history.beginJournal` is wrapped by `sceneJournals`, so it is not affected. Every in-repo caller of the accessor passes one of those wrapped journals, which keeps real-world reach low.
- evidence: read (outerOps.ts:114 returns the accessor's journal as is; sceneJournals.ts:33-39 shows the wrapper that adds replay and notify)
- severity: low
- fix: packages/core/src/core/scene/historyFacade.ts
- size: function
- cause: the journal path skips the `step()` wrapper
- confidence: likely

## The cycle guard `resolving` is one module-wide set of bare `NodeId`s, shared across scenes and readings
- where: packages/core/src/core/scene/effectivePose.ts:71 (resolving / derivedPoseIn)
- scenario: while one scene is deriving node `g`, a `derivePose` (or something it calls) resolves a node with the same id `g` in another scene, or in the same scene under the other reading (`documentPose` called inside an effective derivation). The guard sees `g` as already on the stack, counts a cycle and returns `null`. That node then falls back to its authored pose, and `dropPoseKeyedMemoSlots` throws away the outer node's memo. Ids such as `'a'` and `'g'` are routinely reused across scenes. The set should be keyed by (source document, reading, id).
- evidence: read
- severity: low
- size: line
- cause: guard key missing scene and reading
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
