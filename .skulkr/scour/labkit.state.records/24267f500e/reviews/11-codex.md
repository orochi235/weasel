## Two lab stores sharing a cache never see each other's edits
- where: packages/labkit/src/state/bindLabStore.ts:78 (bindLabStore)
- scenario: Call openLabStore twice with the same adapter and key, then edit a trial through the first store. The shared cache emits a local change, which the second binding filters out. The adapter does not echo its own write, so the second store stays stale and can overwrite the edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts, packages/labkit/src/state/labStorage.ts
- size: design
- cause: event origin identifies the cache rather than the writing binding
- confidence: sure

## A singleton exposes persisted values before a failed first read recovers
- where: packages/labkit/src/state/SingletonExperiment.tsx:64 (SingletonExperimentProvider)
- scenario: A singleton has a stored panel tab, but the adapter's first list rejects. The provider seeds its synthetic trial and renders its children. A child using usePersistedState displays the fallback tab and can write over the stored preference before the retry reads it. The cache skips names with writes queued while unread, so the retry cannot recover that value. Persistence explicitly gates children in this case.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/Persistence.tsx
- size: function
- cause: readiness tests only whether the store exists
- confidence: sure

## A released cache handle can still persist writes while another holder is open
- where: packages/labkit/src/state/labStorage.ts:51 (holdRecords)
- scenario: Open two holders of one cache and close the first. Its records still report writable, and a retained reference can set or delete a value that the live holder sees and flushes to storage. When the same holder is alone, post-close writes are never sent, as the RecordCache contract specifies.
- evidence: read
- severity: medium
- size: design
- cause: release only decrements a counter while all write methods still use the shared cache
- confidence: sure

## Reopening during the last holder's flush can miss its final edits
- where: packages/labkit/src/state/labStorage.ts:55 (holdRecords)
- scenario: Close the last lab with a queued trial edit and open a new lab for the same key before the asynchronous adapter finishes the write. The holder map is cleared before that write finishes, so the new cache can list the previous value. A same-adapter write is not echoed back to the new cache, leaving the reopened lab stale.
- evidence: read
- severity: medium
- size: function
- cause: closing cache removed from the holder map before draining
- confidence: sure

## A migration rewrite overwrites edits from late-load subscribers
- where: packages/labkit/src/state/bindLabStore.ts:125 (writeAtBinding)
- scenario: Open a version-4 record set with a transient first-read failure. Subscribe to the store and edit a loaded trial as soon as it appears. Binding writes that edit via the since diff, then writes the originally migrated trial over it under the same key. After close and reopen, the edit is missing even though the live store showed it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: function
- cause: stale migration records are queued after the subscriber diff
- confidence: sure

## A current trial record can overwrite another lab's legacy layout bucket
- where: packages/labkit/src/state/labRecords.ts:44 (trialRecord)
- scenario: An existing pre-document lab with storageKey `demo:trial` has its layout at `lk:demo:trial:layout`. Open a current singleton with storageKey `demo` and id `layout`. Its trial is written to that same key, so the legacy lab loses its saved layout before it can migrate it.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/readLab.ts, packages/labkit/src/state/helpers.ts
- size: design
- cause: current record keys overlap the raw legacy key namespace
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

<!-- done: 6 findings, files read: 15 -->
