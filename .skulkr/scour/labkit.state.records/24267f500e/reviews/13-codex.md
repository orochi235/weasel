## A compatible instrument swap leaves mounted undo entries in the previous runtime shape
- where: packages/labkit/src/state/hydrate.ts:261 (carriedTrial)
- scenario: An instrument changes its runtime state from `{seen: Set<string>}` to `{items: string[]}` while it has a mounted history. The replacement can decode the previous wire format, so the current state converts. The spread retains `history`, and only the saved `undo` field goes through config migration. A subsequent undo puts the old runtime state and settings back into the new instrument. Persistence also prefers the live history and can feed those old runtime values to the new serializer during the swap itself. This involves already-decoded live history entries, even when both definitions use the same wire format.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts
- size: design
- cause: live history bypasses instrument conversion
- confidence: sure

## Reordering a trial with a stale codec changes its position only in memory
- where: packages/labkit/src/state/bindLabStore.ts:48 (bindLabStore)
- scenario: Start with trials `a,b,z` in that order, then swap z's instrument to a definition that cannot read its state, as in staleTrials.test.ts. Use the store's trial reorder to move z first. The reorder updates all three entries in the in-memory order map but skips z's record entirely. The records end up at a=1, b=2 and z=2. Another reader or a reload with the original instruments shows `a,b,z` again. The stored order can be updated without serializing z's state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labRecordWrites.ts
- size: function
- cause: stale codec suppresses order-only writes
- confidence: sure

## Closing an already-bound lab still accepts store mutations until the next microtask
- where: packages/labkit/src/state/openLabStore.ts:122 (bindOpened)
- scenario: Open a lab successfully, call `const sent = lab.close()`, then call `lab.store.getState().setMode('dark')` in the same turn. Even with no pending read, close awaits before unbinding or closing the holder. The mode action is accepted and flushed by close. Writes queued before closing should be sent, with later store actions outside that boundary.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbinding follows an unconditional await
- confidence: sure

## A cloned trial can share mutable state with its source
- where: packages/labkit/src/state/cloneTrialState.ts:14 (cloneTrialState)
- scenario: Clone a trial whose state codec returns plain state from `serialize` and returns the input from `deserialize`, the identity codec already exercised in snapshots.test.ts. The clone receives the original state object. An instrument that edits that object in place changes both trials. The clone should decode an independent copy of the serialized data, as snapshot loading does.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialOps.ts
- size: line
- cause: codec round trip skips cloning the wire value
- confidence: sure

## A record subscriber can persist an older mode over the newer mode it just set
- where: packages/labkit/src/state/labRecordWrites.ts:170 (writeStoreChanges)
- scenario: With a persisted trial, subscribe to the exposed records and respond to its next local write by setting mode to light. Use one store update to change the trial title and set mode to dark. The trial write invokes the subscriber synchronously, and the nested store change writes light to meta. The outer write then writes dark from its captured state. The store remains light, but peers and a reload get dark.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: design
- cause: reentrant store writes interleave with a captured multi-record update
- confidence: sure

## A late read can replay an older trial over a subscriber's edit
- where: packages/labkit/src/state/bindLabStore.ts:118 (bindLabStore)
- scenario: During a late read, a remote title update arrives for a stored trial and is buffered by `hearEarly`. A one-shot subscriber names the trial when `mergeLate` first exposes it, as in the late-read subscriber test. Binding writes the subscriber's name via `since`, then applies the buffered title to the store without writing it back. The store displays the earlier title while records and a reload carry the subscriber's name. The intervening remote change should be included before the merged trial is presented for edits, or reconciled without replaying it over an edit that won.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: design
- cause: buffered remote updates replay after local merge edits
- confidence: likely

## A read-only transition remounts an already-loaded Persistence subtree
- where: packages/labkit/src/state/Persistence.tsx:31 (Persistence)
- scenario: Mount Persistence on a successfully read cache alongside a Lab sharing its key and adapter. The lab hears a newer meta version and stops the shared cache from writing. When Persistence next renders, it passes false to useRead because writable changed. Since useRead never set its late-read flag on the original fast path, Persistence shows its fallback for a commit, unmounting its children and losing their React state. Readiness should remain true after a loaded cache becomes read-only.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useRead.ts, packages/labkit/src/state/sharedRecords.ts
- size: function
- cause: readiness derives from current write permission
- confidence: sure

## Reopening a provider after a late read can render its children before the new read
- where: packages/labkit/src/state/SingletonExperiment.tsx:63 (SingletonExperimentProvider)
- scenario: Let storage fail at first and recover so a singleton's late read completes. Hide it in React Activity long enough for useOpenOnce to close the handle, then show it while storage is unavailable again. useOpenOnce opens a fresh lab but useRead retains the successful late-read flag of the closed handle. The singleton renders the seed and mounts its children before the new handle has loaded. Persistence has the same readiness leak. Edits or initial effects can now run over an unread cache, which the fallback is meant to prevent.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useRead.ts, packages/labkit/src/state/Persistence.tsx
- size: function
- cause: late-read success is not keyed to the opened handle
- confidence: sure

## Reopening during the last flush can attach a lab to the closing cache
- where: packages/labkit/src/state/labStorage.ts:78 (holdRecords)
- scenario: Use a storage adapter that starts another open of the same lab in its synchronous write notification. Close the last holder with a queued write and no batch in flight. The flush calls the adapter before `entry.closed` is assigned, so `sharedUnder` gives the new open the old cache. The new lab sees writing disabled and opens empty instead of reading a fresh cache after the flush. Its subsequent store edits cannot be saved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closing marker is published after reentrant adapter callbacks
- confidence: sure

## A late read gives simultaneous snapshots a different order from a reload
- where: packages/labkit/src/state/openLabStore.ts:177 (mergeLate)
- scenario: Save a snapshot while storage is unavailable and recover a second snapshot saved by another tab at the same millisecond. If the local snapshot has the smaller ID, mergeLate still appends it after the stored snapshot. The stable timestamp sort in listSnapshots retains that order on screen. A reload uses compareSnapshotOrder and puts the local snapshot first. Both paths should apply the same tie-break.
- evidence: read
- severity: low
- fix:
- size: line
- cause: late snapshot merge bypasses the shared comparator
- confidence: sure

## One lab's late-bind failure disables writes for every holder of its cache
- where: packages/labkit/src/state/openLabStore.ts:112 (bindOpened)
- scenario: Share a key and adapter between a lab and Persistence, with storage temporarily unreadable. The lab creates a trial while waiting, and that trial's serializer throws at late binding, as in the first-write failure test. The catch stops the shared cache, so Persistence also loses its write capability and any queued values even though its own reads and writes are valid. The failed lab binding should be isolated from the other holder.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts, packages/labkit/src/state/sharedRecords.ts
- size: design
- cause: a store-local binding error triggers cache-wide shutdown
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

<!-- done: 11 findings, files read: 15 -->
