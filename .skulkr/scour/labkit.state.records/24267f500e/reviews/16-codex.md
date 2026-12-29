## Late hydration leaves a stale codec attached to a successfully loaded trial
- where: packages/labkit/src/state/openLabStore.ts:183 (mergeLate)
- scenario: While storage is offline, add a trial with a stable id and replace its instrument with a definition that rejects the in-memory state. The store marks that id stale. When storage comes back with a compatible saved trial of the same id, the merge installs it but retains the stale mark because the id never leaves the store. Edits to the loaded trial are skipped by persistence and saving a snapshot is refused, even though the current instrument decoded the replacement successfully.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stale marker survives same-id replacement
- confidence: sure

## Closing a lab allows another synchronous edit to be persisted
- where: packages/labkit/src/state/openLabStore.ts:122 (bindOpened)
- scenario: Invoke close() on a bound lab and then call setMode('dark') synchronously through a retained store reference. The unconditional await before unbind yields even on a normal open with no late read, so the edit is queued and flushed by the close. Close should flush changes queued before the call and end the binding at the call.
- evidence: read
- severity: low
- fix:
- size: line
- cause: asynchronous gap before unbinding
- confidence: sure

## Reordering a trial with a stale codec changes its position only in memory
- where: packages/labkit/src/state/labRecordWrites.ts:114 (writeTrialChanges)
- scenario: Open two trials `a` and `b` at orders 0 and 1. Replace only `b`'s instrument with a definition that cannot decode its previous state, then drag `b` ahead of `a` in the workspace. The writer assigns `b` order 0 in memory but skips its record entirely, while `a` is persisted at order 1. A reload breaks the resulting order-1 tie by id and puts `a` first again. The reorder can persist `b`'s new order while retaining its existing serialized state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: order-only writes share the state serialization gate
- confidence: sure

## A nested edit can be overwritten by the outer persistence write
- where: packages/labkit/src/state/labRecordWrites.ts:106 (writeTrialChanges)
- scenario: An open lab uses its public Zustand store to update trials A and B together. A subscriber on the public record cache reacts to A's local write by setting B's title. That nested edit persists B with the new title. The outer write then continues its captured trial array and persists the older B without the title. The title stays visible in the editing lab but disappears after reload.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: design
- cause: synchronous record notifications reenter a write over captured trials
- confidence: sure

## Undo after an instrument replacement restores settings from the retired schema
- where: packages/labkit/src/state/hydrate.ts:261 (carriedTrial)
- scenario: Make an undoable edit to a mounted trial whose config includes `gridSize`. Replace its instrument with a definition that migrates that setting to `grid.size`, keeping the state codec unchanged. The live config migrates, but `carriedTrial` keeps the live `history` as-is and only migrates the saved `undo` field. The next undo applies the live edit's old config through `trialEditOp` and brings back `gridSize`, removing the new setting the instrument reads.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts, packages/labkit/src/trial/useRestoredHistory.ts
- size: design
- cause: live history bypasses config migration
- confidence: sure

## A config migration cannot preserve auto settings when a field moves
- where: packages/labkit/src/state/hydrate.ts:154 (hydrateTrials)
- scenario: Save a trial with an auto-capable `gridSize` field unpinned, then reopen under an instrument that moves it to the equally auto-capable `grid.size` using the documented `migrateConfig` hook. The hook can move the pinned fallback value in the config but cannot touch the separate `auto` and `autoSeed` arrays. The new field reads as pinned, because auto resolution looks for the new path. Hydrated snapshots and saved undo can likewise restore an obsolete auto path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/instrument/types.ts, packages/labkit/src/instrument/serializers.ts, packages/labkit/src/state/types.ts, packages/labkit/src/state/instrumentHooks.ts, packages/labkit/src/state/savedUndo.ts
- size: design
- cause: migration only sees config values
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
