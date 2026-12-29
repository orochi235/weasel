## A live instrument replacement leaves mounted undo steps on the previous schema
- where: packages/labkit/src/state/hydrate.ts:250 (carriedTrial)
- scenario: Edit a mounted trial with an old config key, then replace its instrument with one whose migrateConfig renames that key. The current config migrates and the saved undo payload is mapped, but the live history is carried over by the spread. Undo still applies the live edit's old config. If the replacement also changes the in-memory state type, persisting the trial can call its new serializer on old live history states even after conversion of the current state succeeded. The undo steps should be migrated or retired before reuse.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/store.ts, packages/labkit/src/state/savedUndo.ts, packages/labkit/src/trial/useRestoredHistory.ts
- size: design
- cause: only the saved undo payload is migrated
- confidence: sure

## Reopening a hidden provider can expose values before its new cache is read
- where: packages/labkit/src/state/Persistence.tsx:31 (Persistence)
- scenario: Open a Persistence provider inside React Activity while storage is temporarily unavailable. Let its late read succeed, hide the Activity long enough for useOpenOnce to close the cache, then show it while storage is unavailable again. useRead still holds true from the first cache and Persistence renders children as soon as the second, unread cache is returned. A child's usePersistedState sees its default and can queue a write over the stored value. The singleton provider makes the same readiness call on a reopened lab and can expose its temporary seeded trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useRead.ts
- size: function
- cause: readiness survives a change of cache identity
- confidence: sure

## A stored trial that replaces a temporary trial inherits its stale codec mark
- where: packages/labkit/src/state/openLabStore.ts:183 (mergeLate)
- scenario: Open with an unavailable adapter, add a trial with a stable id, then replace its instrument with a definition that rejects the temporary trial's state. Let storage recover with a record at that id that the replacement definition can decode. The stored trial replaces the temporary one, but the stale mark survives because the id remains present. Editing the successfully loaded trial then silently skips persistence, and a later definition change can use the temporary trial's codec on the replacement state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: late replacement retires undo but leaves stale-state metadata
- confidence: sure

## A reorder can be lost when a trial's state is stale
- where: packages/labkit/src/state/labRecordWrites.ts:115 (writeTrialChanges)
- scenario: Save trials a and b at orders 0 and 1. Replace a's instrument with one that cannot decode its state, then use the reorder command to move b before a. The writer assigns b order 0 and a order 1 in memory but skips writing a, so both stored records have order 0. Reopening with a definition that can read both states sorts a before b by id. The reorder should persist without reserializing a's incompatible state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: ordering writes depend on state serialization
- confidence: sure

## A late legacy read loses the saved color mode if folding cannot write
- where: packages/labkit/src/state/openLabStore.ts:169 (mergeLate)
- scenario: Open a lab with initial mode auto while storage is temporarily unreadable. The retry reads a legacy document in dark mode, but a full disk prevents folding it into records and readLab stops writes while returning the document. mergeLate loads the old trials and layout but keeps auto because writable is false. The same readable document opened on the first attempt supplies dark mode even when the fold fails.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/readLab.ts
- size: function
- cause: write permission doubles as evidence that a document supplied its mode
- confidence: sure

## An early remote change can undo a merge subscriber's edit only in memory
- where: packages/labkit/src/state/bindLabStore.ts:118 (bindLabStore)
- scenario: A recovering lab reads trial a, then hears another writer replace a before binding. A store subscriber responding to the late merge renames a, as supported by the since option. Binding writes that rename to the cache, then applies the older heard replacement under write suppression. The store now has the remote title while the cache and the next reload have the subscriber's title. Both should agree on the winning edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: design
- cause: replay of early notifications follows the write of newer subscriber edits
- confidence: sure

## A record subscriber can cause an older store change to overwrite its newer edit
- where: packages/labkit/src/state/labRecordWrites.ts:163 (writeStoreChanges)
- scenario: Subscribe to an opened lab's records and set the store mode to dark when a local layout record changes. Make one store update that changes layout and sets mode to light. The synchronous layout notification calls setMode and the nested binding writes dark. The outer binding resumes and writes light from its earlier snapshot. The store stays dark and a reload reads light.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: design
- cause: synchronous record notifications interleave two store transitions
- confidence: sure

## One lab's failed late merge disables persistence for other holders
- where: packages/labkit/src/state/openLabStore.ts:112 (bindOpened)
- scenario: Open a lab and a Persistence provider on the same adapter and key while storage is unavailable. Add a trial whose instrument serializer throws, then let storage recover. The lab fails while writing the trial at binding. Its catch calls stopWriting on the shared cache, so the Persistence provider can display loaded values but its later writes never reach storage. The serialization failure belongs to one lab binding.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/sharedRecords.ts
- size: function
- cause: a binding-local error stops the underlying shared cache
- confidence: sure

## Snapshots saved during an outage can be listed after newer snapshots
- where: packages/labkit/src/state/openLabStore.ts:177 (mergeLate)
- scenario: Save a snapshot in a lab whose first read failed, then have another writer save a newer snapshot while the adapter is still unavailable. The late merge concatenates stored snapshots before locally built snapshots regardless of their timestamps, so a consumer reading savedSnapshots sees newest before oldest. A reload or a subsequent remote snapshot change sorts that same pair oldest first.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/labRecords.ts
- size: line
- cause: late merge bypasses the shared snapshot comparator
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

<!-- done: 9 findings, files read: 15 -->
