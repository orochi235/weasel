## `history.canUndo()` answers from the open journal while `undoDepth()`/`entries()` answer from the engine
- where: packages/core/src/core/scene/historyFacade.ts:184 (createSceneHistory, `history` object)
- scenario: open a journal through `scene.history.beginJournal(...)` on a scene with an empty engine stack and make one edit. `history.canUndo()` is `true` (it asks `env.activeJournal()`), but `history.undoDepth()` is `0` and `history.entries().undo` is empty. A consumer that enables its Undo button or draws a history list from `undoDepth()`/`entries()` shows nothing to undo while `history.undo()` does take an edit back. The same question gets two answers from one `History` object.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/historyFacade.ts
- size: function
- cause: canUndo/canRedo read `stack()`, depth and entries read `engine`
- confidence: likely

## `restoreHistory` can throw after the stacks are already replaced when a `kit:remove` payload is malformed
- where: packages/core/src/core/scene/historyIds.ts:17 (idsNamedBy)
- scenario: `restoreHistory(snapshot, { recovery: 'best-effort' })` with a `kit:remove` (or its revert) op whose `args.nodes` holds `null`, or is a non-iterable such as a number. `engine.restore` accepts it, since the engine never reads kit payloads, and replaces the stacks. Then `idsNamedBy` runs `n.id` on `null` or `for…of` over a number and throws a TypeError. `restoreHistory` throws after the history has changed, never calls `notify()`, and leaves `named` stale. Expected: best-effort returns a report and never throws on payload shape; strict leaves the history untouched.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/historyIds.ts
- size: line
- cause: unchecked payload shape in id walk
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
