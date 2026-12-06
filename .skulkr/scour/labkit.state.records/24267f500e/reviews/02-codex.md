## An empty trial ID makes useTrialId throw inside its provider

- where: packages/labkit/src/state/context.tsx:65 (useTrialId)
- scenario: A SingletonExperimentProvider receives id="" and creates the trial with that ID. A child calling useTrialId gets an exception claiming the provider is missing, although its context supplies the trial ID. The missing-context sentinel is null.
- evidence: read
- severity: low
- fix:
- size: line
- cause: falsy check on a string context value
- confidence: sure

## Empty trial IDs are written but cannot be read back

- where: packages/labkit/src/state/labRecords.ts:51 (parseRecordName)
- scenario: Add a trial with id="" through addTrial or SingletonExperimentProvider and close the store. The writer emits "trial:", but the reader rejects that name. On reload the trial is absent, and SingletonExperimentProvider recreates it with its initial state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: writer and parser disagree on an empty ID
- confidence: sure

## A partial migration can be accepted as complete on the next open

- where: packages/labkit/src/state/openLabStore.ts:274 (writeConfirmed)
- scenario: An adapter silently drops a trial write and successfully saves meta. The readback detects the missing trial and leaves the old document intact. On the next open readLab finds meta and loads the incomplete records, so the missing trial stays invisible even after storage recovers.
- evidence: read
- severity: high
- fix:
- size: function
- cause: commit marker written before payload verification
- confidence: sure

## Folding legacy buckets can delete another lab's current trial

- where: packages/labkit/src/state/openLabStore.ts:197 (foldOldStorage)
- scenario: A current lab with storageKey="a" has a trial with ID "layout", stored at lk:a:trial:layout. Opening a fresh lab with storageKey="a:trial" reads that same key as its own legacy layout bucket, copies the trial into its layout, and deletes the original after migration. The first lab loses the trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/document.ts, packages/labkit/src/state/labRecords.ts
- size: design
- cause: unencoded legacy keys alias encoded record paths
- confidence: sure

## Null entries in a legacy document crash hydration

- where: packages/labkit/src/state/hydrate.ts:143 (hydrated)
- scenario: Open a pre-record document with one valid trial and a null entry in its trials array, or a null entry in saves. The array passes document normalization. During the fold, forming the record name can throw while reading the null entry's ID. If that document is supplied directly to createLabStore, hydration catches the initial error and then throws again while logging stored.id, so the good entries cannot open either.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labRecords.ts, packages/labkit/src/state/document.ts
- size: function
- cause: unchecked array members and unsafe failure reporting
- confidence: sure

## Reordering trials can overwrite an unrelated edit from another tab

- where: packages/labkit/src/state/labRecordWrites.ts:109 (writeTrialChanges)
- scenario: With trials A, B and C in two tabs, the first tab edits C while the second tab swaps A and B before hearing that edit. The reorder queues full records for all three trials, including the second tab's stale C even though C's index is unchanged. If that batch reaches storage last, it restores stale C and loses the edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: renumbering rewrites untouched trial payloads
- confidence: sure

## A remote write from a newer labkit can still change the live store

- where: packages/labkit/src/state/labRecordReads.ts:93 (remoteState)
- scenario: A storage adapter delivers a future-version meta record alongside a trial in one remote batch. The meta branch disables writing, but the same loop still hydrates the trial using this version's hooks and installs it. On reopening the same records, readLab refuses the future version and never hydrates that trial.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: version guard applies only to the meta record
- confidence: sure

## Edits triggered by a remote store notification are lost on reload

- where: packages/labkit/src/state/bindLabStore.ts:38 (bindLabStore)
- scenario: A caller subscribes to the open store and responds to a remote trial update by synchronously setting a layout value or updating a different trial. Zustand immediately notifies the binding about the nested local change. The remote flag is still set, so the local value appears in memory but is neither written nor sent to other tabs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blanket suppression covers nested local mutations
- confidence: sure

## Closing during a late migration allows storage writes after close resolves

- where: packages/labkit/src/state/openLabStore.ts:90 (bindOpened)
- scenario: A list retry lands and the late fold waits on a legacy document read. The caller closes the opened store before that read finishes. Close flushes the cache and resolves, but the pending fold can then call the adapter directly to write the records and delete the legacy keys.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: close does not join the late migration
- confidence: sure

## Opening persistence during render leaks a cache when React abandons the render

- where: packages/labkit/src/state/Persistence.tsx:27 (Persistence)
- scenario: A transition renders Persistence and a later sibling suspends. A subsequent navigation abandons that render before commit. useOpenOnce already started openRecords during render, which installs browser lifecycle listeners and can subscribe to storage. The cleanup effect never mounts, so the cache stays open. SingletonExperimentProvider has the same opening path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useOpenOnce.ts, packages/labkit/src/state/SingletonExperiment.tsx
- size: design
- cause: resource acquisition before commit
- confidence: sure

## Live snapshot lists can disagree with the order after reload

- where: packages/labkit/src/state/labRecordReads.ts:58 (remoteSnapshot)
- scenario: Two tabs save snapshots while disconnected from each other's changes. The tab with the later snapshot receives the older snapshot afterward and appends it. Trial chrome lists snapshots in this array order, but reopening the same records sorts by savedAt and reverses those two entries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remote application bypasses the load-time snapshot sort
- confidence: sure

## Adding an instrument after open leaves its saved state in serialized form

- where: packages/labkit/src/state/hydrate.ts:130 (rehydrated)
- scenario: Open a stored trial while its instrument is absent, then register the instrument with setInstruments. For example, its deserializer turns a stored array into a Set and its serializer calls Set.values or Set.has. The late hydration repairs config only, so the instrument receives the array. If the config changed, persistence can immediately call the new serializer with the array and throw.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/store.ts
- size: design
- cause: late hydration lacks state decoding and provenance
- confidence: sure

## Rehydration ignores migrations that change structured-clone configuration values

- where: packages/labkit/src/state/hydrate.ts:130 (rehydrated)
- scenario: An IndexedDB-backed instrument has a config field holding a Map. A replacement instrument's config migration changes a Map entry without changing the surrounding keys. Both configs produce the same JSON text because Map serializes as an empty object. setInstruments keeps the original config and silently drops the migration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JSON equality used for structured-clone data
- confidence: sure

## A lab with persistence disabled still queues unwritable records

- where: packages/labkit/src/state/openLabStore.ts:83 (bindOpened)
- scenario: A stored lab has a future-version meta record. readLab stops writes and returns an empty working document. Adding a trial still drives the binding and fills the cache's pending queue, even though that queue can never send. close reports failed writes, and direct cache reads can see values the supposedly disabled persistence binding installed.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: binding ignores permanently stopped persistence
- confidence: sure

## A remote trial reset can leave its previous instrument undo active

- where: packages/labkit/src/state/labRecordReads.ts:37 (remoteTrial)
- scenario: Two tabs have a trial with a mounted instrument-owned history. One resets the trial and persists its new state with no own undo. The receiving tab replaces the record, but it neither signals a restart nor clears the mounted source. The history restoration hook skips absent undo, so that tab can still undo a pre-reset edit and can serialize the stale history on its next trial write.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useRestoredHistory.ts
- size: function
- cause: absent remote history is treated as no update
- confidence: sure

## Two tabs can fold the same legacy document and overwrite a post-migration edit

- where: packages/labkit/src/state/openLabStore.ts:248 (foldOldStorage)
- scenario: Two opens both read the legacy document before either writes meta. The first finishes, a user edits a migrated trial, and that edit flushes. The second open then resumes its pending migration and directly writes the old trial over the edit. The fold never rechecks which generation of storage it is replacing.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unsynchronized read and unconditional migration writes
- confidence: sure

## Legacy theme keys returned as JSON text lose the saved mode

- where: packages/labkit/src/state/document.ts:114 (readLegacyDocument)
- scenario: A raw-string adapter returns the old theme value as JSON text containing "dark" with its quotes. The legacy reader parses JSON text for the other buckets but compares the theme before parsing. Migration falls back to the supplied initial mode and deletes the original theme key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inconsistent legacy value parsing
- confidence: sure

## Files read

packages/labkit/src/state/Persistence.tsx
packages/labkit/src/state/SingletonExperiment.tsx
packages/labkit/src/state/bindLabStore.ts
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

<!-- done: 17 findings, files read: 14 -->
