## A reopened persistence provider can mount children before its replacement cache reads
- where: packages/labkit/src/state/Persistence.tsx:31 (Persistence)
- scenario: A provider initially waits for a failed storage read to recover, setting useRead's internal read flag. React Activity hides it long enough for useOpenOnce to close the cache and then shows it while storage is unavailable again. The next cache is unread, but the retained flag immediately releases the fallback and permits children to write before the stored values arrive. The singleton has the same gate at packages/labkit/src/state/SingletonExperiment.tsx:63, where it can expose an editable seed that the late merge replaces.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useRead.ts
- size: function
- cause: read flag survives the cache it describes
- confidence: sure

## The trial copy can share mutable state with the original
- where: packages/labkit/src/state/cloneTrialState.ts:13 (cloneTrialState)
- scenario: Use the wrapper codec from packages/labkit/src/state/records.pbt.test.ts, which serializes an object as { wrapped: state } and deserializes by returning wrapped. Duplicating the trial returns the exact live state object. An in-place edit to a nested list in the duplicate also edits the source. Trial edit history uses the same helper, so the saved before-state can change with the live state.
- evidence: read
- severity: medium
- size: line
- cause: codec round-trip skips copying the encoded data
- confidence: sure

## A newer-version batch is partly applied when its meta conflicts with a pending write
- where: packages/labkit/src/state/bindLabStore.ts:97 (bindLabStore)
- scenario: A local mode change queues a meta write. A subscribed adapter delivers one batch containing newer-version meta plus a replacement trial. Storage's remote handler calls onOverruled with the meta, then emits the accepted trial change. The handler stops persistence but leaves the following trial notification eligible for hydration and replacement. If that trial uses a new encoding, it can disappear from the open lab. The same batch is rejected when there is no pending meta write.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labRecordReads.ts
- size: function
- cause: overruled meta is separated from the batch version gate
- confidence: sure

## Editing one trial can revert a sibling lab's pending orderless-trial edit
- where: packages/labkit/src/state/bindLabStore.ts:59 (bindLabStore)
- scenario: Two open labs share a storage adapter and a saved trial B without an order. A holder writes an updated B record with no order, then the other lab edits trial A in the same turn, before the shared cache's microtask reports the B change. The order backfill serializes the second lab's old B over the updated record. The first holder's B notification is superseded. Backfilling the order should preserve the cached B payload.
- evidence: read
- severity: medium
- size: function
- cause: order backfill uses the lagging store as source of record data
- confidence: sure

## Editing a title in response to a remote load can persist the previous undo
- where: packages/labkit/src/state/bindLabStore.ts:79 (bindLabStore)
- scenario: A mounted trial has instrument undo and receives another tab's state with its own saved undo. A synchronous store subscriber sets the trial's title in response. The title change is written immediately, but the instrument's useHeldOwnHistory restores the incoming undo in an effect. serializeTrials therefore uses the still-mounted old history and overwrites the incoming undo. The remote state and the new title should be saved with the remote undo.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts, packages/labkit/src/trial/useRestoredHistory.ts
- size: design
- cause: persistence can read mounted history before remote history adoption
- confidence: sure

## Closing a bound lab leaves it subscribed through the next microtask
- where: packages/labkit/src/state/openLabStore.ts:122 (bindOpened)
- scenario: Call close on an already-bound lab and then call setMode on its store before awaiting the close promise. The unconditional await of reading yields even when reading is null, giving the still-bound store subscriber time to enqueue and persist that edit. An incoming record in the same gap can still modify the closing store. Closing should detach the binding when called and wait for storage work already in progress.
- evidence: read
- severity: low
- size: line
- cause: asynchronous yield precedes unbinding
- confidence: sure

## A schema rename moves the value but silently turns off its automatic setting
- where: packages/labkit/src/state/hydrate.ts:154 (hydrateTrials)
- scenario: A user enables automatic grid sizing at gridSize, then the instrument migrates its configuration to grid.size as in the migrateConfig example. Hydration moves the pinned value but leaves auto pointing at gridSize. The new resolver uses the pinned grid.size value and the UI treats it as manual. The same migration leaves stale paths in the reset seed, snapshots, and saved undo. The current migration hook can only return config, so an instrument cannot migrate those paths with the value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/instrument/types.ts, packages/labkit/src/state/types.ts, packages/labkit/src/state/savedUndo.ts
- size: design
- cause: migration excludes path-indexed settings metadata
- confidence: sure

## Reordering around a stale trial records a position the trial never takes
- where: packages/labkit/src/state/labRecordWrites.ts:115 (writeTrialChanges)
- scenario: Trials a, b, c are stored at positions 0, 1, 2. An instrument replacement fails to convert b, as in staleTrials.test.ts. Drag c before b. The order map moves b to position 2, but bindLabStore skips writing b to protect its state. Disk now has both b and c at position 1, so a reload with the original instrument breaks the tie by id and shows a, b, c again. The reorder should preserve b's encoded payload and persist its position.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: position updates depend on serializing stale trial state
- confidence: sure

## Late recovery ignores the theme of a successfully read legacy document when its migration cannot be written
- where: packages/labkit/src/state/openLabStore.ts:169 (mergeLate)
- scenario: Open with initialMode auto, then recover from an initial list failure and read a version-3 dark lab. The adapter refuses the migrated meta write. readLab returns the parsed dark document and stops writes to preserve the old copy. The late merge takes its trials and layout but keeps auto because records are unwritable. The same legacy lab opens in dark mode if the first list succeeds.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/readLab.ts
- size: function
- cause: persisted mode provenance depends on cache writability
- confidence: sure

## Reopening from an adapter callback during the final flush can return the closing cache
- where: packages/labkit/src/state/labStorage.ts:78 (holdRecords)
- scenario: A typed adapter's set callback opens the same lab with the same adapter while close is sending its last queued write. The storage queue can call set synchronously inside cache.close. sharedUnder still sees an entry without closed and assigns the new holder to it. The holder receives the closing cache, so openLab takes the late-read path and readLab returns an empty document because the cache is unwritable. A new holder should wait for the closing flush and open its own cache.
- evidence: read
- severity: medium
- size: function
- cause: closing entry is marked after calling the adapter
- confidence: sure

## Files read

packages/labkit/src/state/Persistence.tsx
packages/labkit/src/state/SingletonExperiment.tsx
packages/labkit/src/state/bindLabStore.ts
packages/labkit/src/state/cloneTrialState.ts
packages/labkit/src/state/context.tsx
packages/labkit/src/state/document.ts
packages/labkit/src/state/helpers.ts
packages/labkit/src/state/hydrate.ts
packages/labkit/src/state/index.ts
packages/labkit/src/state/instrumentHooks.ts
packages/labkit/src/state/labRecordReads.ts
packages/labkit/src/state/labRecordWrites.ts
packages/labkit/src/state/labRecords.ts
packages/labkit/src/state/labStorage.ts
packages/labkit/src/state/openLabStore.ts

<!-- done: 10 findings, files read: 15 -->
