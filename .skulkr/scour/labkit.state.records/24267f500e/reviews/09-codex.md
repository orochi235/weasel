## Two lab stores on one page diverge despite sharing their record cache
- where: packages/labkit/src/state/bindLabStore.ts:79 (bindLabStore)
- scenario: Open two stores with the same adapter and storage key, then add a trial in the first. Both stores hold the cache shared by holdRecords, so the second receives the write with a local origin and ignores it. Its trial list stays stale even after flushing, though the stores are bound to the same records.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labStorage.ts
- size: design
- cause: origin identifies the cache rather than the binding
- confidence: sure

## Migration rewrites can overwrite edits made during late hydration
- where: packages/labkit/src/state/bindLabStore.ts:125 (writeAtBinding)
- scenario: After a failed initial read, let a version-4 lab arrive and have a store subscriber update a restored trial's title when the trial appears. Binding first writes the subscriber edit against since, then queues the migration's original trial payload at the same key. The running store shows the new title, but reload restores the old one.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: migration payload supersedes a newer binding write
- confidence: sure

## A remote history update can be replaced by the history from before it
- where: packages/labkit/src/state/bindLabStore.ts:68 (bindLabStore)
- scenario: Unmount a trial's instrument history so ownUndo parks it. An update from a second tab replaces the trial and includes a newer own history. The parked history survives because clearing only runs when the replacement has no own history. If the first tab edits the trial title before remounting the instrument, writeTrial uses the parked history in preference to the replacement's undo and writes the older history back.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts
- size: function
- cause: remote replacement leaves a stale parked history
- confidence: sure

## An instrument swap decodes a trial after its config migration has already failed
- where: packages/labkit/src/state/hydrate.ts:200 (rehydratedTrial)
- scenario: Replace an instrument with a version whose config migration rejects an old config, but whose deserializer can decode the state independently of config. Opening that trial cold leaves its record alone and reports it as unreadable. On a live swap, rehydrated returns the old trial and rehydratedTrial continues decoding, creating a replacement with the new state and the rejected config. Binding then writes that mixed-version record back.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unchanged trial also signals failed config migration
- confidence: sure

## A legacy layout bucket can be loaded as another lab's trial
- where: packages/labkit/src/state/labRecords.ts:145 (documentOfRecords)
- scenario: Open the current lab with storage key `drawing` alongside a legacy lab with key `drawing:trial`. The legacy adapter stores its layout object at `lk:drawing:trial:layout`. The current lab reads that as trial id `layout` and fabricates a trial from the layout object, which has no instrument or view. Deleting that phantom trial also deletes the other lab's layout bucket.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/document.ts, packages/labkit/src/state/readLab.ts
- size: design
- cause: legacy bucket keys overlap the record namespace and trial payloads are unchecked
- confidence: sure

## Remounting a fallback accumulates callbacks on a shared unread cache
- where: packages/labkit/src/state/Persistence.tsx:41 (useRead)
- scenario: Keep one Persistence provider mounted while storage is unavailable and repeatedly mount and unmount another provider with the same adapter and key. The first holder keeps the cache alive. Every mount adds a callback to its pending whenRead promise. Cleanup only flips a flag, leaving each closure attached until storage recovers, which may never happen.
- evidence: read
- severity: low
- fix: packages/storage/src/firstRead.ts
- size: design
- cause: pending read observers cannot unsubscribe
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
