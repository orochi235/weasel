## Switching instrument codecs can leave undo entries in the old state format
- where: packages/labkit/src/state/hydrate.ts:250 (carriedTrial)
- scenario: Make an undoable edit while an instrument's state is a number. Switch to a definition whose deserializer accepts those old numbers and converts them to objects with a nested position. The current state comes across, but the live undo still holds numbers. The new serializer tries to access the nested position on those numbers when binding writes the converted trial, and the persistence write throws. In an unmounted trial, the saved undo payload also bypasses the conversion and is written back in the old format.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/hydrate.ts, packages/labkit/src/state/savedUndo.ts
- size: design
- cause: codec conversion covers the current state only
- confidence: sure

## An early remote change can undo an edit made in response to the late merge
- where: packages/labkit/src/state/bindLabStore.ts:115 (bindLabStore)
- scenario: Open with storage unreadable. During the late read, another writer changes trial A after the document was captured. A store subscriber responding to the merge retitles A. Binding first queues the new title via the `since` diff, then applies the earlier remote change over it. The store shows the remote title while its record has the subscriber's title queued for persistence. Apply the early remote changes before exposing the merged state or reconcile them with the post-merge edits.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: design
- cause: remote replay follows subscriber edits
- confidence: sure

## A newer-version meta record dropping out of the applied batch lets its trial changes through
- where: packages/labkit/src/state/bindLabStore.ts:95 (bindLabStore)
- scenario: Queue a local mode change, then receive one adapter batch with a newer-version meta record and a change to a different, unqueued trial. Storage delivers the meta through `onOverruled` and the trial through the ordinary change subscription. The first callback stops writing, but the second still hydrates the trial because its batch no longer contains meta. A newer state can replace or remove a readable trial even though the batch is supposed to be refused.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: version refusal is not carried across the two callbacks
- confidence: sure

## Reordering a stale trial can save the wrong order
- where: packages/labkit/src/state/labRecordWrites.ts:112 (writeTrialChanges)
- scenario: Trials `a` and `b` have stored orders 0 and 1. Replace `a`'s instrument with one that cannot deserialize its state, leaving its tile open and marked stale. Drag `b` ahead of `a` in the trial workspace. The order map becomes `b:0, a:1`, but binding skips writing stale `a` entirely, so storage holds two order-zero records. Reload puts `a` ahead of `b` by the id tiebreak. The old payload can be preserved while updating its order.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: stale-payload guard also suppresses order changes
- confidence: sure

## Renaming an Auto setting migrates its pinned value but loses its Auto selection
- where: packages/labkit/src/state/hydrate.ts:154 (hydrateTrials)
- scenario: An instrument supports Auto for `gridSize`, then moves the setting to `grid.size` using the documented config-migration hook. On reload, the pinned value moves to `grid.size` but the trial's `auto` still contains `gridSize`. The resolver checks the current leaf's path, so the instrument now uses the pinned value instead of answering Auto. Snapshot loads, undo configs and Reset seeds have the same gap because their Auto paths also live outside the objects passed to the migration.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts, packages/labkit/src/state/types.ts, packages/labkit/src/instrument/types.ts
- size: design
- cause: migration receives values without their stored Auto paths
- confidence: sure

## A late read can erase saved undocked panels for an unreadable trial
- where: packages/labkit/src/state/openLabStore.ts:184 (mergeLate)
- scenario: While storage is away, create a trial and undock a panel. The late read has a trial with the same id whose state the current instrument cannot decode, along with saved undocked panels for it. The merge drops the local trial and middleware docks every merged panel for that id. The binding writes this as an undock change, so a later open with the compatible instrument cannot restore its saved panels.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/openLabStore.ts
- size: function
- cause: undock merge and writes do not distinguish unreadable stored trials from closed ones
- confidence: sure

## Reopened persistence providers can show children before the new cache has read
- where: packages/labkit/src/state/Persistence.tsx:31 (Persistence)
- scenario: The provider opens while its adapter's first read fails, and a retry later succeeds. This sets `useRead`'s state to true. Hide the provider with React Activity until `useOpenOnce` closes its holder, then show it again while the adapter is unavailable. The new holder is unread, but the preserved readiness flag belongs to the old holder. Children render against empty records, and their edits can queue writes that supersede the saved values when the read lands. The singleton provider also accepts the previous holder's readiness and can show its seed trial before loading the saved one.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/SingletonExperiment.tsx, packages/labkit/src/state/useRead.ts
- size: function
- cause: readiness survives a change of holder
- confidence: sure

## A late replacement inherits the stale codec mark of the trial it replaced
- where: packages/labkit/src/state/openLabStore.ts:184 (mergeLate)
- scenario: While storage is away, add trial `a`, then switch instruments to a definition that cannot read that trial's old state, marking `a` stale. The late read supplies a persisted trial of the same id already in the new definition's format. It hydrates successfully and replaces the local object, but the stale mark is keyed by id and stays. Edits to the replacement are silently skipped by binding and saving a snapshot is refused. The normal remote replacement clears this mark in `bindLabStore`.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: line
- cause: late merge omits stale-codec cleanup
- confidence: sure

## An early mode edit from an older tab can leave migrated records stamped with the old version
- where: packages/labkit/src/state/bindLabStore.ts:137 (writeRewrite)
- scenario: Open version-4 records and prepare the rewrite to version 5. Before binding, a version-4 tab edits the mode. Binding skips the entire meta rewrite because it heard that key change, then applies the remote mode. Subsequent trial edits can save version-5 undo while the shared meta still says version 4, and the old tab can continue overwriting those records. The meta write needs to preserve the incoming mode while advancing the version when the incoming writer is also on the older format.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: rewrite conflict handling treats version and mode as one field
- confidence: sure

## A late read leaves the snapshot array in a different order from a fresh open
- where: packages/labkit/src/state/openLabStore.ts:177 (mergeLate)
- scenario: Save snapshot A while storage is unavailable. Another writer saves snapshot B later, before this store's first successful read. The late merge exposes `savedSnapshots` as B then A because it appends the locally built snapshots after the stored snapshots. A reload or the next incoming snapshot change sorts those same records as A then B. Subscribers to the public snapshot array see an established order change even when the two snapshots are unmodified.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/openLabStore.ts
- size: line
- cause: late merge concatenates snapshots without applying their comparator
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
