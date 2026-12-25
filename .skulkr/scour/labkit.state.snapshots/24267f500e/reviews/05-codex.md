## A snapshot load can discard parked undo even when loading fails
- where: packages/labkit/src/state/snapshotActions.ts:31 (restart)
- scenario: With the instrument history parked after unmount, load a save whose instrument deserializer throws. The old trial remains in the store, but its parked history was already dropped. Remounting loses its undo despite the failed load.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: undo discarded before fallible preparation
- confidence: sure

## Concurrent legacy opens can overwrite edits made after migration
- where: packages/labkit/src/state/readLab.ts:168 (foldOldStorage)
- scenario: Two tabs open the same old lab and both pass the meta check before either writes it. If one tab pauses before writing a trial, the other can finish migrating and persist an edit to that trial. When the paused tab resumes it overwrites the edit with the legacy copy and can still confirm its own writes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: design
- cause: migration ownership checked before an asynchronous write sequence
- confidence: sure

## Switching instrument serializers leaves existing snapshots in the previous format
- where: packages/labkit/src/state/store.ts:103 (setInstruments)
- scenario: Save a trial under an instrument whose serializer emits an array, then replace that instrument under the same name with one whose new codec expects an object. The live trial goes through both codecs. The save only gets a config migration, so loading it passes the old array to the new deserializer and can throw.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/hydrate.ts
- size: function
- cause: instrument replacement updates only the snapshot config
- confidence: sure

## Instrument history edits can go unsaved when the undo and redo tops stay the same
- where: packages/labkit/src/state/ownUndo.ts:64 (holdOwnUndo)
- scenario: An instrument hands over a branching History via trialHistoryOf and later discards an inactive branch. The history notifies, but neither active stack's top or availability changes. The store never writes the deletion, and the removed branch returns when the saved trial opens.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts, packages/labkit/src/trial/trialHistoryOf.ts
- size: design
- cause: availability and top timestamps do not identify the serialized history
- confidence: sure

## A mounted source without clear can persist pre-reset undo against the new state
- where: packages/labkit/src/state/snapshotActions.ts:32 (restart)
- scenario: An instrument implements serialize and restore on its TrialHistorySource and omits optional clear. Reset writes the new trial while ownUndoOf still exposes the old steps. The mounted trial fences its old settings ops, but no clear notification replaces the persisted stack. Reopening rebuilds those ops under a fresh fence, so Undo can restore settings from before Reset.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts, packages/labkit/src/trial/useTrialSnapshot.ts
- size: design
- cause: live instrument history survives the reset persistence boundary
- confidence: sure

## Removing all instrument tools can leave the old tool selected in the trial record
- where: packages/labkit/src/state/store.ts:149 (withDeclaredTool)
- scenario: Set a trial's tool to an instrument-declared brush, then replace the definition under that name with one with no tools capability. The guard treats the missing tool list as a reason to preserve the brush id, although it is no longer declared and the trial's tool slot should fall back.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing tool list bypasses validation
- confidence: sure

## Removing a legacy session step can strand a saved redo branch
- where: packages/labkit/src/state/savedUndo.ts:66 (withoutSessionSteps)
- scenario: In a branching instrument history, a persisted state edit forks from a guide-only step saved before those steps became session-only. Restore filters out the guide step but leaves the branch anchored to its id. The live history can never stand at that id to offer the branch, though the persisted edit could still be reached from the preceding state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: legacy filtering leaves branch anchors pointing at deleted entries
- confidence: likely

## Quarantining old storage can publish previously incomplete records as a complete lab
- where: packages/labkit/src/state/readLab.ts:137 (foldOldStorage)
- scenario: A legacy conversion writes some trial records and stops before meta, then the remaining legacy document becomes unreadable. The next open quarantines it, returns an empty lab, and writes current meta next to the partial trial records. The following open treats those records as a complete lab and resurrects the partial trials. A tab observing the meta can also disagree with the tab that returned empty.
- evidence: read
- severity: low
- fix:
- size: function
- cause: quarantine path stamps meta without reconciling the existing body
- confidence: sure

## Files read

packages/labkit/src/state/ownUndo.ts
packages/labkit/src/state/readLab.ts
packages/labkit/src/state/records.fixture.tsx
packages/labkit/src/state/savedUndo.ts
packages/labkit/src/state/snapshotActions.ts
packages/labkit/src/state/snapshots.ts
packages/labkit/src/state/store.ts
packages/labkit/src/state/trialFields.ts
packages/labkit/src/state/trialRecordActions.ts
packages/labkit/src/state/trialRestarts.ts
packages/labkit/src/state/types.ts
packages/labkit/src/state/undock.ts
packages/labkit/src/state/useOpenOnce.ts
packages/labkit/src/state/usePersistedState.ts
packages/labkit/src/state/useTrialState.ts
packages/labkit/src/state/view.ts
packages/labkit/src/state/watchTrialHistories.ts

<!-- done: 8 findings, files read: 17 -->
