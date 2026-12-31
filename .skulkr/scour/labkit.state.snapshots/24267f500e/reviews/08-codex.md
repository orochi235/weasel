## Replacing a trial from storage can preserve and resave undo for the previous state
- where: packages/labkit/src/state/ownUndo.ts:180 (retireOwnUndo)
- scenario: Mount an instrument history that supports serialization but has no optional clear method, take a step, then accept a replacement trial record with no instrument undo. The parked copy is discarded, but the live source remains saveable, so a subsequent save can attach the pre-replacement history to the replacement state. Restarting a trial already withholds such a source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement does not withhold an uncleared source
- confidence: sure

## Opening an encoded lab can give a legacy neighbor's layout to the wrong lab
- where: packages/labkit/src/state/readLab.ts:135 (aliasedAt)
- scenario: A legacy lab with storage key `a%3Ab` has layout and theme buckets but no workspace bucket, a combination readLegacyDocument supports. Open the lab with key `a:b` first. Its cache sees the neighbor's layout under its own layout record name, misses the alias because there is no workspaces bucket, and adopts the layout through labWithoutMeta. After it writes meta, the legacy neighbor treats the shared layout key as a live record of the other lab and skips its own layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alias detection requires one optional legacy bucket
- confidence: sure

## Closed trials retain their restart counters until a later restart
- where: packages/labkit/src/state/trialRestarts.ts:50 (markTrialRestart)
- scenario: Reset several open trials and close them all, leaving the lab open. The counters for those trials are still returned by trialRestarts and remain in the store's map indefinitely if no remaining trial is restarted. The close path should forget the counters when it removes the trial.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/store.ts
- size: function
- cause: restart counters are pruned only by another restart
- confidence: sure

## Kept values expose the storage marker for undefined and delete it on an undefined update
- where: packages/labkit/src/state/useKeptValues.ts:29 (useKeptValues)
- scenario: Use a persisted selection of type `string | undefined`, with initial value `'overview'`, as in the persisted-state tests. After the setter stores undefined, a kept read or updater receives the marker object instead of undefined. A kept updater returning undefined after a string value writes raw undefined, deleting the record and bringing back `'overview'` in the hook.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/usePersistedState.ts
- size: function
- cause: kept reads and writes bypass the persisted value codec
- confidence: sure

## A write from another holder's subscriber is attributed to the outer holder
- where: packages/labkit/src/state/sharedRecords.ts:98 (seatsAt)
- scenario: Open two holders on the same cache. A's local subscriber responds to A writing one record by writing a second record through B. The backing cache queues that nested notification until the current delivery returns. B's write scope has ended and A's is still active when the notification is delivered, so A hears the second write as local and B hears it as remote. A lab binding filters local changes out of its inbound record updates, so it can miss B's write.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: design
- cause: writer identity is inferred at delivery instead of captured at mutation
- confidence: sure

## An instrument replacement leaves live undo entries in the previous config and state shapes
- where: packages/labkit/src/state/store.ts:110 (createLabStore.setInstruments)
- scenario: Open the Grid configuration with a `size` field, record an undoable edit, then swap in the definition from the rename test that migrates `size` to `width`. The current record and saved undo config are migrated, but a mounted trial's live History is retained with steps that captured `size`. Undo writes the old settings back into the migrated trial. The same path can write old-format state from an edit entry after a serializer change.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/hydrate.ts, packages/labkit/src/trial/trialEditOp.ts
- size: design
- cause: instrument replacement migrates the record without reconciling live operations
- confidence: sure

## A reopened provider can expose its children before its new storage read lands
- where: packages/labkit/src/state/useRead.ts:23 (useRead)
- scenario: Open a Persistence provider whose first read fails and later succeeds. Hide it in a React Activity long enough to close it, then show it again and have the first read of the reopened cache fail. The hook still returns true from the previous cache's late read, so the provider shows the children against unread defaults and an edit can queue a write over the value the new cache has yet to read.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: late-read state is retained without the identity of the open instance
- confidence: sure

## A retained persisted-state setter can recreate records after its trial closes
- where: packages/labkit/src/state/usePersistedState.ts:76 (usePersistedState)
- scenario: A trial widget starts asynchronous work and its completion calls the widget's persisted-state setter. Close the trial before that work completes. The close deletes the trial's value records, but the retained setter still has the writable lab cache and the old trial key and writes it back. Closing the trial is documented to delete its trial-scoped values.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/Persistence.tsx
- size: design
- cause: cached setter writes without checking whether its trial still exists
- confidence: sure

## A JSON-encoded legacy layout is dropped when it is the only old bucket
- where: packages/labkit/src/state/readLab.ts:218 (foldOldStorageNow)
- scenario: For an unencoded storage key, leave only the legacy layout bucket containing a JSON string such as `{"w":{"h":3}}`, using the old storage format in the migration tests. The key looks like a current layout record, so the opener skips legacy parsing. Recovery passes the string to current document normalization, which expects an object and returns an empty layout. Binding writes current meta, so later opens also skip the legacy parser.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlapping key names are classified without checking the stored layout representation
- confidence: sure

## Files read

packages/labkit/src/state/ownUndo.ts
packages/labkit/src/state/readLab.ts
packages/labkit/src/state/records.fixture.tsx
packages/labkit/src/state/savedUndo.ts
packages/labkit/src/state/sharedRecords.ts
packages/labkit/src/state/snapshotActions.ts
packages/labkit/src/state/snapshots.ts
packages/labkit/src/state/staleTrials.ts
packages/labkit/src/state/store.ts
packages/labkit/src/state/trialFields.ts
packages/labkit/src/state/trialRecordActions.ts
packages/labkit/src/state/trialRestarts.ts
packages/labkit/src/state/types.ts
packages/labkit/src/state/undock.ts
packages/labkit/src/state/useKeptValues.ts
packages/labkit/src/state/useOpenOnce.ts
packages/labkit/src/state/usePersistedState.ts
packages/labkit/src/state/useRead.ts
packages/labkit/src/state/useTrialState.ts
packages/labkit/src/state/view.ts
packages/labkit/src/state/watchTrialHistories.ts

<!-- done: 9 findings, files read: 21 -->
