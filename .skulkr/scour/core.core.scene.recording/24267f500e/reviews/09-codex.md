# Weasel review — `core.core.scene.part3_1`

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Ownership handoffs and cleanup  
**Revision verification** The supplied snapshot had no Git metadata. The SHA is the supplied revision.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 4 | 4 |

## WSL-SCENE-JOURNAL-BATCH-HANDOFF — Journal cancellation can undo an edit made before the journal opened

**Location** `packages/core/src/core/scene/sceneJournals.ts:112`  
**Severity** Medium

**Behavior.** If a batch changes a node and then opens a journal before returning, canceling that journal later reverses the earlier node change.

**Evidence.** `begin` immediately opens and tracks the journal, so `innermost()` selects it as the edit target. The batch recorder looks up its journal only when the batch finishes and sends the entire collected entry there (`packages/core/src/core/scene/recorder.ts:150–156`). The entry therefore includes writes made before the journal opened. The wrapper’s `cancel` replays the raw journal’s cancellation, which walks that entry back.

## WSL-SCENE-LOAD-HALF-STATE — History listeners can observe and alter a partially loaded document

**Location** `packages/core/src/core/scene/scene.ts:232`  
**Severity** Medium

**Behavior.** Loading a snapshot into a scene with undo history can expose an empty node tree to a history subscriber. If that subscriber adds a node with an ID in the incoming snapshot, the valid load can fail after the old document and its history have already been cleared.

**Evidence.** `loadState` validates in a separate scene, resets the live document, clears history, and only then constructs the incoming nodes. Reset clears the live node map (`packages/core/src/core/scene/sceneState.ts:84–90`). History clear synchronously emits when entries existed (`packages/history/src/history.ts:114–118`, `packages/history/src/versionClock.ts:24–30`). A listener can therefore write into the live scene between reset and construction. The construction loop applies each add directly, so an ID collision at that point interrupts the replacement (`packages/core/src/core/scene/treeEdits.ts:125–131`).

## WSL-SCENE-REPLAY-OUTER-ROLLBACK — Failed replay can leave an earlier adapter operation applied

**Location** `packages/core/src/core/scene/sceneReplay.ts:29`  
**Severity** Medium

**Behavior.** If a replay first applies a registered adapter operation that changes state outside the scene and a later operation fails, replay throws while the earlier adapter change remains. Retrying the step can apply that change again.

**Evidence.** `outerOps.rebuild` accepts operations from the configured op registry and binds them to the history adapter (`packages/core/src/core/scene/outerOps.ts`, `rebuild`). `replayOps` then calls each operation’s `apply` directly. Its wrapper uses the scene’s applied log (`packages/core/src/core/scene/sceneRecording.ts:135–136,178`), which rolls back logged scene writes. The direct loop bypasses the history applier that inverts successfully applied whole operations on failure (`packages/history/src/entryOps.ts:53–66,82–87`).

## WSL-SCENE-DATA-SPARSE-EQUALITY — Updating a sparse array can silently drop new data

**Location** `packages/core/src/core/scene/sameValue.ts:7`  
**Severity** Low

**Behavior.** Updating node data from a one-slot sparse array to `['value']` silently leaves the original array in place.

**Evidence.** The arrays have equal lengths, and `Array.prototype.every` skips the hole in the old array, so `sameValue` returns `true` without examining the new value. The scene’s `update` method treats that result as a no-op and skips recording the replacement (`packages/core/src/core/scene/fieldEdits.ts:48–52`).

## Files read

- `packages/core/src/core/scene/sceneReplay.ts`
- `packages/core/src/core/scene/rigidFoldable.ts`
- `packages/core/src/core/scene/sceneMutators.ts`
- `packages/core/src/core/scene/sceneEdits.ts`
- `packages/core/src/core/scene/sceneJournals.ts`
- `packages/core/src/core/scene/sceneRegistry.ts`
- `packages/core/src/core/scene/sameValue.ts`
- `packages/core/src/core/scene/scene.ts`
- `packages/core/src/core/scene/sceneChanges.ts`
- `packages/core/src/core/scene/sceneRecording.ts`
- `packages/core/src/core/scene/renderRank.ts`
- `packages/core/src/core/scene/scenePoseAdapter.ts`

<!-- done: 4 findings, files read: 12 -->
