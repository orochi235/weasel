## `scene.history.subscribe`/`getVersion` stay silent on journal edits that change what `scene.history.canUndo`/`canRedo` answer
- where: packages/core/src/core/scene/historyFacade.ts:184 (createSceneHistory, `history` object: `canUndo`/`canRedo` vs `getVersion`/`subscribe`)
- scenario: a mode machine opens a journal through `scene.history.beginJournal`, and an edit is applied (it goes to the journal). `history.canUndo()` now answers from the journal (`stack()` → `env.activeJournal()`) and turns true, but `history.getVersion()` / `history.subscribe` forward to the engine, whose version a journal edit does not bump (the journal keeps its own `version` and only subscribes to the engine, `packages/history/src/journal.ts:178-184`). A generic `History` consumer, e.g. `useSyncExternalStore(history.subscribe, history.getVersion)` beside `history.canUndo()` as `forge/src/shell/cssVars/varsHistory.ts:83` does, keeps showing a disabled Undo through the whole journaled edit, and likewise after a journal undo/redo. The facade answers "what does undo step" from the journal for `canUndo`/`undo` and from the engine for the change signal.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts
- size: function
- cause: change signal not journal-aware while the answers are
- confidence: likely

## `restoreHistory`, `clear`, `prune` and `switchBranch` run under an open journal that `jumpToHistoryIndex` and `goto` refuse
- where: packages/core/src/core/scene/historyFacade.ts:146 (methods.restoreHistory), :170-176 (history.clear / prune / switchBranch / dropRedo)
- scenario: with a journal open (an ongoing gesture or text edit holding edits over the stack top), a caller restores a history snapshot or clears/prunes. `jumpToHistoryIndex` refuses exactly this ("The journal's edits are applied over this stack's top, so stepping under them would rewrite what they edit"), but these replace or rewrite the stacks under the journal anyway; the journal's commit then grafts its entry onto a stack whose top state is not the one its edits were made over (for `restoreHistory`, one whose head the scene no longer matches). The same question — may the engine's stacks change under an open journal — is answered two ways.
- evidence: read
- severity: low
- size: function
- cause: journal guard only on the goto path
- confidence: likely

## `idsNamedBy` throws on a `null` entry in a restored `kit:remove` payload's `nodes`, after the engine already took the snapshot
- where: packages/core/src/core/scene/historyIds.ts:17 (idsNamedBy)
- scenario: `restoreHistory(snapshot, { recovery: 'best-effort' })` on a corrupted save whose `kit:remove` args hold `nodes: [null]` (or a non-array `nodes`, e.g. an object, which is not iterable). `engine.restore` keeps the entry (the op still rebuilds or becomes a placeholder), then `idsNamedBy(engine.serialize())` evaluates `n.id` on `null` and throws a TypeError: the best-effort restore throws after replacing the stacks, `named` is left from before, and `notify()` never runs. The guard checks `args` for null/object but not each node or that `nodes` is an array.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/historyIds.ts
- size: line
- cause: unguarded element access on untrusted payload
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

<!-- done: 3 findings, files read: 15 -->
