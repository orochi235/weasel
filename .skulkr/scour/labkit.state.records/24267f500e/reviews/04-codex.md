## A provided empty trial ID is treated as a missing provider
- where: packages/labkit/src/state/context.tsx:65 (useTrialId)
- scenario: A caller renders `<TrialIdProvider trialId="">` with a matching trial or simply reads its context via `useTrialId()`. The hook throws the outside-provider error even though the provider supplied a string. The missing-provider sentinel is null.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/useTrialState.ts
- size: line
- cause: truthiness check on a nullable string
- confidence: sure

## A null stored array entry crashes hydration of the whole lab
- where: packages/labkit/src/state/hydrate.ts:143 (hydrated)
- scenario: A caller passes a parsed document to the public createLabStore API with a null element next to valid trials or snapshots. Hydration accesses the null entry inside its guarded callback. The catch then reads the same null entry's id and throws, so the valid entries do not load and the bad entry is not isolated.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: diagnostic assumes failed record has valid shape
- confidence: sure

## An empty trial ID is written but ignored on reopen
- where: packages/labkit/src/state/labRecords.ts:51 (parseRecordName)
- scenario: A caller adds a trial with the string ID `""` using the store API. The writer persists it as `trial:` and creates meta, but the reader rejects that record name on reload and in other tabs. The key encoder and decoder should agree on accepted IDs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: decoder rejects an ID its encoder accepts
- confidence: sure

## A partial legacy migration can be marked complete
- where: packages/labkit/src/state/openLabStore.ts:274 (writeConfirmed)
- scenario: An adapter silently drops one trial write during a legacy fold but accepts the subsequent meta write. The readback detects the missing trial and this open keeps the old document, but the next open sees current-version meta and ignores the old document, so the trial disappears. Meta should only commit the fold after the data records have been confirmed.
- evidence: read
- severity: high
- fix:
- size: function
- cause: completion marker written before confirming data
- confidence: sure

## A new lab-scoped value can be consumed as another lab's legacy layout
- where: packages/labkit/src/state/labRecords.ts:31 (valueRecord)
- scenario: A lab with key `a` persists a lab-scoped object named `layout`, at `lk:a:value:lab:layout`. Opening a separate lab with key `a:value:lab` treats that exact key as its old layout bucket, copies it and deletes it after migration. Both labs should retain independent state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts, packages/labkit/src/state/document.ts
- size: design
- cause: encoded record namespace overlaps raw legacy keys
- confidence: sure

## A local mode change can overwrite a newer lab's version marker
- where: packages/labkit/src/state/bindLabStore.ts:41 (bindLabStore)
- scenario: A v5 tab changes mode and has its meta write queued. Another tab then writes v6 meta before the debounce expires. The cache reports that change through `onOverruled`, which the lab binding does not watch. The v5 tab writes its queued meta over v6 and keeps persisting. A pending local mode change should not suppress the newer-version guard.
- evidence: read
- severity: high
- fix: packages/labkit/src/state/labRecordReads.ts
- size: function
- cause: version guard runs only for remote changes accepted by the cache
- confidence: sure

## Binding after a late read can leave subscriptions installed when serialization throws
- where: packages/labkit/src/state/bindLabStore.ts:53 (bindLabStore)
- scenario: While the first storage read is unavailable, a caller adds a trial whose serializer throws. When storage comes back, bind installs the undo, store and record subscriptions before writing that trial. The throw prevents bind from returning the unsubscriber, so the open store's late-read catch disables writing yet even close cannot remove those subscriptions. Editing the retained store can still call the failing serializer after close.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription setup has no rollback on failed initial write
- confidence: sure

## A store subscriber's edit during a late merge can vanish on reload
- where: packages/labkit/src/state/openLabStore.ts:129 (mergeLate)
- scenario: A caller watches for a known stored trial to appear after recovery and sets that trial's title from a synchronous store subscription. That notification runs before the persistence binding is installed. The initial write only includes IDs built during the outage, so the title is visible in memory but missing after close and reopen.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: design
- cause: merge is published before persistence observes edits
- confidence: sure

## Deleting an unreadable trial leaves its order entry behind
- where: packages/labkit/src/state/labRecordWrites.ts:73 (deleteDiscarded)
- scenario: A long-lived lab repeatedly receives trials it cannot deserialize and discards each via `discardUnreadable`. Remote hydration inserts each ID into the order map before attempting to deserialize. The discard deletes its persisted records but leaves its ID in the map, so the map and the scan cost for each new trial grow with all historical discards.
- evidence: read
- severity: low
- fix:
- size: line
- cause: discard does not clear trial order metadata
- confidence: sure

## Legacy folding can throw before hydration gets a chance to isolate a bad entry
- where: packages/labkit/src/state/labRecords.ts:80 (recordsOfDocument)
- scenario: A legacy trials array has a null entry next to valid trials. Normalization accepts the array, but folding reads the null entry's id to mint a key. The open rejects on every retry, before hydration or quarantine, so the valid trials are inaccessible.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: function
- cause: conversion assumes each element has a record shape
- confidence: sure

## A discarded React render can leave a persistence cache alive
- where: packages/labkit/src/state/Persistence.tsx:27 (Persistence)
- scenario: During a concurrent render that is abandoned before commit, the provider starts `openRecords` via `useOpenOnce`. The cache can install its storage and page lifecycle listeners, but the effect that would eventually close it never runs. SingletonExperimentProvider starts a bound lab through the same render-phase path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useOpenOnce.ts, packages/labkit/src/state/SingletonExperiment.tsx
- size: design
- cause: resource acquisition in render with effect-only cleanup
- confidence: sure

## Persistence renders editable children after a failed read
- where: packages/labkit/src/state/Persistence.tsx:27 (Persistence)
- scenario: A transient adapter error prevents the first listing, but a persisted control already has a value on disk. `openRecords` resolves an unread cache after the error, so the provider drops its documented loading fallback and renders the control's initial value. An edit based on that value queues a write and takes precedence over the actual saved value when recovery lands.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache availability is mistaken for completed loading
- confidence: sure

## Concurrent snapshots can appear in different menu orders across tabs
- where: packages/labkit/src/state/labRecordReads.ts:57 (remoteSnapshot)
- scenario: Two tabs each save a snapshot of the same trial before receiving the other's write. Each has its local snapshot first and appends the remote one. The Load snapshot menu iterates this array directly, so the tabs disagree and reloading can reorder it. Reopening sorts by savedAt, with no explicit tie breaker for saves in the same millisecond.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/labRecords.ts, packages/labkit/src/state/labRecordWrites.ts, packages/labkit/src/state/snapshotActions.ts
- size: function
- cause: remote insertion preserves arrival order instead of persisted order
- confidence: sure

## A late legacy fold may write and delete keys after close resolves
- where: packages/labkit/src/state/openLabStore.ts:90 (bindOpened)
- scenario: The first read fails and a retry starts a legacy fold, with the old-document get still pending. The caller closes the lab and awaits close. When the get eventually resolves, the fold uses the adapter directly to write records and delete the old data before the continuation checks closed. The closed store can still modify storage, including while a replacement lab is opening.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifecycle guard surrounds binding but does not cover migration I/O
- confidence: sure

## Read-only labs queue a tombstone for each trial they create and close
- where: packages/labkit/src/state/bindLabStore.ts:38 (bindLabStore)
- scenario: An older tab opens records with future-version meta, which permanently stops writing. The store still binds and callers can repeatedly add and remove a trial. Each removed ID remains as a tombstone in the cache write queue, which cannot flush while stopped. A read-only session grows memory with the total number of discarded IDs rather than its active trials.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/openLabStore.ts, packages/storage/src/records.ts
- size: function
- cause: write binding and cache enqueue continue after permanent write stop
- confidence: sure

## A lone UTF-16 surrogate throws while forming a storage key
- where: packages/labkit/src/state/labRecords.ts:9 (labPrefix)
- scenario: A caller derives a storage key from a label using a one-code-unit truncation, and the boundary splits an emoji. The resulting JavaScript string is accepted by the provider API, but encodeURIComponent throws a URIError during open. The same encoding issue affects caller-supplied trial IDs and persisted value names.
- evidence: read
- severity: low
- fix:
- size: function
- cause: URI encoding requires well-formed UTF-16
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

<!-- done: 16 findings, files read: 14 -->
