## An empty trial ID is rejected inside its own provider
- where: packages/labkit/src/state/context.tsx:65 (useTrialId)
- scenario: Mount TrialIdProvider with trialId="" and call useTrialId in a child. The hook throws the outside-provider error even though the provider supplied a string and null is the missing-context value.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/useTrialState.ts
- size: line
- cause: truthiness check on a nullable string
- confidence: sure

## Legacy JSON-encoded theme preferences disappear on migration
- where: packages/labkit/src/state/document.ts:114 (readLegacyDocument)
- scenario: A legacy adapter returns JSON strings for its old buckets, including the value '"dark"' under the theme key. The collection buckets are decoded but the theme falls back to auto, losing the saved preference.
- evidence: read
- severity: low
- fix:
- size: line
- cause: theme bypasses legacy JSON decoding
- confidence: sure

## Null entries in an imported document abort hydration
- where: packages/labkit/src/state/hydrate.ts:143 (hydrated)
- scenario: Pass createLabStore an imported initial document with one null trial entry alongside good trials. Reading the null entry triggers the catch block, which dereferences the same null while logging. Store creation aborts instead of skipping the bad entry. The snapshot path fails the same way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: error reporting assumes the failed record has fields
- confidence: sure

## An incomplete migration can publish current metadata and hide the original trials
- where: packages/labkit/src/state/openLabStore.ts:274 (writeConfirmed)
- scenario: While folding a v3 lab, an adapter silently drops a trial write but accepts meta. Readback detects the missing trial and leaves the original document in storage. The next open sees meta, trusts the incomplete record set, and never reads the intact original document.
- evidence: read
- severity: high
- fix:
- size: function
- cause: commit marker written before payload verification
- confidence: sure

## A null legacy trial or snapshot prevents the lab from opening
- where: packages/labkit/src/state/labRecords.ts:80 (recordsOfDocument)
- scenario: A v3 lab document contains a null entry among real trials. normalizeDocument accepts the array, then recordsOfDocument reads t.id before hydration can skip the entry. The whole open rejects and subsequent opens repeat the failure. A null snapshot takes the same path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/document.ts, packages/labkit/src/state/openLabStore.ts
- size: function
- cause: migration encodes unchecked collection entries
- confidence: sure

## An empty trial ID writes a record that reload and other tabs ignore
- where: packages/labkit/src/state/labRecords.ts:51 (parseRecordName)
- scenario: An openLabStore caller adds a trial with the string ID "". The writer stores it as trial:, but parseRecordName treats the empty segment as absent. Other tabs never see the trial and it disappears on reopen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: record encoder and parser disagree on empty IDs
- confidence: sure

## Discarded unreadable trials leave their order entries behind
- where: packages/labkit/src/state/labRecordWrites.ts:146 (writeStoreChanges)
- scenario: In a long-running tab, repeatedly receive unreadable trials with different IDs and discard them in the UI. remoteTrial registers each order but discard removes only storage records. Local deletions do not pass through remoteTrial, so the order map retains every discarded ID and subsequent insertions scan them all.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unreadable discard bypasses order cleanup
- confidence: sure

## Rewriting an orderless trial can move it only in other tabs
- where: packages/labkit/src/state/labRecordReads.ts:36 (remoteTrial)
- scenario: Two tabs load trials A and B with missing order fields and both display A then B. Another writer sends an updated A still without order. A tab processing the update assigns A a new end position even though it already knows A's order. Reopening the same records reconstructs A then B, while the live tab shows B then A.
- evidence: read
- severity: low
- fix:
- size: line
- cause: remote fallback allocates a fresh order for existing IDs
- confidence: sure

## Closing during a late migration can return before storage writes finish
- where: packages/labkit/src/state/openLabStore.ts:90 (bindOpened)
- scenario: The initial list fails, a retry finds a v3 document, and its first migration write stalls. Closing the opened lab during that write closes the record cache and returns. When the write resolves, foldOldStorage continues writing and deletes the original document despite teardown.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: close does not coordinate with in-progress migration
- confidence: sure

## A migration can delete data from a different lab with a colon in its key
- where: packages/labkit/src/state/openLabStore.ts:254 (foldOldStorage)
- scenario: Lab "a" stores a trial with ID "layout", so its record is lk:a:trial:layout. Opening lab "a:trial" with no document reads that same key as its old layout bucket. It copies the other lab's trial into its own layout and deletes the original key after verification. Lab "a" loses its trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/document.ts, packages/labkit/src/state/labRecords.ts
- size: design
- cause: encoded record namespace overlaps unencoded legacy keys
- confidence: sure

## A peer update can land in the cache before binding and never reach the lab
- where: packages/labkit/src/state/openLabStore.ts:81 (bindOpened)
- scenario: Tab A folds a legacy document and is waiting for confirmation or legacy-key cleanup. Tab B opens using the new meta and edits a trial. A's cache takes the remote edit, but A then initializes its store from the earlier legacy document and subscribes after the edit notification. A displays the stale state and its next edit can overwrite B's.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: design
- cause: cache changes between document capture and binding are not replayed
- confidence: sure

## A failed first metadata write hides trial records that landed successfully
- where: packages/labkit/src/state/openLabStore.ts:167 (readLab)
- scenario: Create the first trial in a fresh lab and close it. The close flush lands the trial record but its separate meta write fails. Reopen after storage recovers. The trial remains in storage, but the missing meta sends opening down the legacy path, which returns an empty lab. No future write is queued to finish the first flush.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labRecordWrites.ts, packages/labkit/src/state/labRecords.ts
- size: design
- cause: missing metadata conflates an empty lab with a partial first save
- confidence: sure

## Local writes made by a subscriber during remote delivery are silently dropped
- where: packages/labkit/src/state/bindLabStore.ts:38 (bindLabStore)
- scenario: Subscribe to an open store and update a separate local trial when a peer changes another trial. The subscriber's synchronous update is applied while applyingRemote is true, so the persistence subscriber skips it. Closing and reopening loses that local update even though it changed the store.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: remote suppression also covers nested local mutations
- confidence: sure

## Abandoned provider renders leave open storage subscriptions
- where: packages/labkit/src/state/Persistence.tsx:27 (Persistence)
- scenario: Render Persistence alongside a sibling that suspends on the initial render, then navigate away before that boundary commits. useOpenOnce starts openRecords during render. When the promise resolves, the cache has subscribed to storage and page-leave events, but the provider's effect never ran so its close cleanup was never installed. SingletonExperimentProvider opens a lab the same way.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useOpenOnce.ts, packages/labkit/src/state/SingletonExperiment.tsx, packages/labkit/src/lab/Lab.tsx
- size: design
- cause: resource acquisition precedes React commit
- confidence: sure

## Registering a missing instrument leaves its trial state in storage form
- where: packages/labkit/src/state/hydrate.ts:119 (rehydrated)
- scenario: Open a lab before a lazy-loaded instrument is available. The persisted state is an array of entries and the instrument normally deserializes that array into a Map. Register it with setInstruments. Its trial now has the instrument's config but still holds the array, so code calling state.get fails. A config repair can also trigger serialization of the array as though it were a live Map.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/store.ts
- size: design
- cause: late hook registration rehydrates config only
- confidence: sure

## Closing a singleton's trial leaves its children mounted without a trial
- where: packages/labkit/src/state/SingletonExperiment.tsx:61 (SingletonExperimentProvider)
- scenario: Mount a singleton with a child that uses useTrialState, then remove its trial through the exposed lab store or from another tab sharing that store. The provider still renders the children with the deleted ID, so useTrialState throws and the experiment goes to its error boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic trial existence is checked only at opening
- confidence: sure

## A lone surrogate in a storage name or record ID throws during URI encoding
- where: packages/labkit/src/state/labRecords.ts:9 (labPrefix)
- scenario: Use a string produced by truncating an emoji to one UTF-16 code unit as a storage key. encodeURIComponent throws URIError and prevents opening. A similarly truncated trial ID or persisted value name throws through the same encoding pattern, and an added trial has already entered the local store by the time the persistence subscriber throws.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/SingletonExperiment.tsx
- size: function
- cause: URI component encoding is partial over JavaScript strings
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
