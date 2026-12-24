## Two open lab stores sharing a cache miss each other's edits
- where: packages/labkit/src/state/bindLabStore.ts:78 (bindLabStore)
- scenario: Open two stores with the same adapter and key, then change the mode or remove a trial in the first. Both hold the same cache, which emits the edit as local, so the second store keeps its old mode or trial and can later write stale state over the first store's edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labStorage.ts, packages/labkit/src/state/openLabStore.ts
- size: design
- cause: cache-local origin treated as store-local origin
- confidence: sure

## A replacement instrument can rewrite a trial after its config migration failed
- where: packages/labkit/src/state/hydrate.ts:200 (rehydratedTrial)
- scenario: Replace an instrument whose new config migration throws for one old trial but whose state codec can read the old payload. The config helper catches the migration failure and returns the held trial, then state conversion succeeds and produces a new record. The store installs the new hooks and the binding persists that record despite the failed config migration. Keep the old record intact as on a failed reload.
- evidence: read
- severity: medium
- size: function
- cause: failed migration and unchanged config share the same return value
- confidence: sure

## Binding a migrated late read overwrites edits made by merge subscribers
- where: packages/labkit/src/state/bindLabStore.ts:101 (bindLabStore)
- scenario: The first storage read fails, then retry loads a version-4 lab. A subscriber sees the merged trial and gives it a new title. Binding queues that edit via `since`, then queues the pre-edit trial from the migration rewrite under the same key. The current store shows the new title, but reopening restores the old title. A subscriber's deletion can likewise be undone on disk.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: function
- cause: migration rewrite runs after newer local changes
- confidence: sure

## Reopening during the last holder's flush can keep a stale cache
- where: packages/labkit/src/state/labStorage.ts:55 (holdRecords)
- scenario: Close the last holder after editing a value on an async adapter, then acquire the same key while the close write is still pending. The new cache can read before the write commits. The adapter excludes its own writes from notifications, so the new cache can keep the previous value indefinitely even after close reports success.
- evidence: read
- severity: medium
- size: function
- cause: shared entry removed before its pending flush finishes
- confidence: sure

## A parked instrument history can overwrite newer undo from another tab
- where: packages/labkit/src/state/bindLabStore.ts:68 (takeRemote)
- scenario: Unmount an instrument's history source while its trial stays open, so its undo parks. Another tab writes that trial with its own newer undo. Before the source remounts, retitle the local trial. The binding keeps the parked data because incoming undo exists, then serializes the parked data ahead of the incoming undo and sends the old history back to storage.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts
- size: function
- cause: parked history invalidated only when incoming undo is absent
- confidence: sure

## Instrument replacement leaves saved undo encoded with the previous codec
- where: packages/labkit/src/state/hydrate.ts:200 (rehydratedTrial)
- scenario: Change an instrument's state encoding from an object to an array while a trial has stored undo that has not been restored. The top-level state moves through the old serializer and new deserializer, but stored undo receives only config migration. Restoring undo uses the new deserializer on the old objects and can fail, even though the trial itself loaded.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts
- size: function
- cause: codec migration covers current state but skips saved edit states
- confidence: sure

## The singleton mounts persisted widgets before a failed first read recovers
- where: packages/labkit/src/state/SingletonExperiment.tsx:56 (SingletonExperimentProvider)
- scenario: The first list fails transiently while a previously stored widget value exists. The singleton seeds and mounts its children immediately. A widget using `usePersistedState` renders its default, and an edit from that value queues a write ahead of the first read. Recovery then sends it over the saved value. The provider's loading fallback should cover the unread cache, as it does under `Persistence`.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/Persistence.tsx
- size: function
- cause: trial presence used as the readiness check for persisted values
- confidence: sure

## An unread shared cache retains each closed lab until storage recovers
- where: packages/labkit/src/state/openLabStore.ts:75 (bindOpened)
- scenario: Keep one holder open while an adapter's list keeps failing. Repeatedly open a second lab over the same adapter and key, build a trial, then close it. Each opening attaches a callback to the same pending `whenRead` promise. Closing only sets a flag, so the pending callbacks retain the closed stores and their trials for the duration of the outage, with no bound as more labs open and close.
- evidence: read
- severity: low
- fix: packages/storage/src/firstRead.ts, packages/storage/src/records.ts
- size: design
- cause: uncancellable readiness callback retains closed store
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

<!-- done: 8 findings, files read: 15 -->
