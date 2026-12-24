## Two stores opened against the same adapter and key do not synchronize
- where: packages/labkit/src/state/bindLabStore.ts:78 (bindLabStore)
- scenario: Open two labs with the same adapter object and key, then edit a trial or set the color mode in the first. The shared cache emits a local change and the second store filters it out. The adapter does not echo its own writes, so the second store remains stale and can overwrite the first store's edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labStorage.ts, packages/labkit/src/state/openLabStore.ts
- size: design
- cause: cache origin used as store origin
- confidence: sure

## Reopening during the final close reads stale records
- where: packages/labkit/src/state/labStorage.ts:51 (holdRecords)
- scenario: Change a trial and unmount the last provider, then immediately mount a new one on the same adapter and key while the asynchronous close flush is pending. The old cache leaves the pool before the writes land, so the new cache can read the old values and miss the final writes because the adapter does not report its own writes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labStorage.ts
- size: function
- cause: pool entry removed before flush completes
- confidence: sure

## A binding rewrite can overwrite edits made by late-merge subscribers
- where: packages/labkit/src/state/bindLabStore.ts:101 (bindLabStore)
- scenario: After a failed initial read, storage recovers with version-4 trial records. A store subscriber sees the merged trial and changes its title. The binding first writes that edit via the since diff, then queues the version rewrite from the pre-edit document for the same trial, restoring the old title in storage. The live title should survive a reload.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: stale migration rewrite runs after live diff
- confidence: sure

## Singleton widgets can overwrite their saved values before the first read succeeds
- where: packages/labkit/src/state/SingletonExperiment.tsx:61 (SingletonExperimentProvider)
- scenario: A singleton has a saved counter of 10, the first storage read fails temporarily, and its child increments a usePersistedState counter initialized to 0. The singleton mounts the child against the unread cache, so the updater queues 1 and can overwrite 10 when storage recovers. The documented hook loads the saved value before first render, as the standalone Persistence provider already enforces.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/Persistence.tsx
- size: function
- cause: singleton exposes unread cache to children
- confidence: sure

## Reset loses a trial's seeded settings after a config field rename
- where: packages/labkit/src/state/hydrate.ts:118 (hydrateTrials)
- scenario: A trial opens with a seed of { width: 40 }. An instrument upgrade renames width to size and migrates the active config. Reopening shows size 40, but Reset uses the unmigrated configSeed via resetTrial in trial/trialOps.ts and restores the default size. The persisted seed should keep the opening setting under its new name. Live instrument replacement also leaves the seed untouched.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialOps.ts
- size: design
- cause: config migration omits the reset seed
- confidence: sure

## A late replacement can keep undo steps from the trial it replaced
- where: packages/labkit/src/state/openLabStore.ts:149 (mergeLate)
- scenario: During a temporary read failure, a caller opens a trial with a stable id and makes edits through its instrument's own history. The late read supplies an existing trial with that id and no saved instrument history. mergeLate sets the stored trial but leaves the mounted own history intact. useHeldOwnHistory skips restoration when the saved history is absent, so an undo can act on edits from the trial built during the outage. The replacement should clear that history as the remote binding does.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: late merge bypasses own-history cleanup
- confidence: likely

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
