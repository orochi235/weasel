## An abandoned render leaves its Persistence cache subscribed
- where: packages/labkit/src/state/Persistence.tsx:27 (Persistence)
- scenario: Mount Persistence under Suspense and let its fallback suspend, then navigate away before that tree commits → the render-phase initializer still opens a cache. The effect that would close it never runs, so the cache keeps its storage subscription and page-leave listener.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useOpenOnce.ts
- size: design
- cause: opening resources during render
- confidence: sure

## An abandoned singleton render can persist its initial trial
- where: packages/labkit/src/state/SingletonExperiment.tsx:44 (SingletonExperimentProvider)
- scenario: Start rendering a fresh singleton under Suspense with a suspending fallback, then leave before it commits → the open callback still creates and persists the synthetic trial. The lab binding stays live without a mounted owner, and a later real mount can pick up the abandoned render's initial state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useOpenOnce.ts
- size: design
- cause: opening and seeding a lab during render
- confidence: sure

## The empty string is accepted as a trial ID but rejected when read from context or storage
- where: packages/labkit/src/state/context.tsx:65 (useTrialId)
- scenario: Pass id="" to SingletonExperimentProvider → the provider creates the trial and binds it under trial:, but useTrialId throws inside the provider and parseRecordName ignores the stored trial on reopen. The ID should work across both paths or be explicitly rejected at entry.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/labRecords.ts, packages/labkit/src/state/SingletonExperiment.tsx
- size: design
- cause: inconsistent empty ID handling
- confidence: sure

## A null item in a legacy document prevents the whole lab from opening
- where: packages/labkit/src/state/openLabStore.ts:246 (foldOldStorage)
- scenario: Open a version-3 document containing trials: [null, validTrial] or saves: [null, validSnapshot] → normalization accepts either array, then recordsOfDocument throws on the null member's ID. The open rejects and leaves healthy records inaccessible on every retry. Other unreadable documents get quarantined, and hydration failures in individual records are isolated.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/document.ts, packages/labkit/src/state/labRecords.ts
- size: function
- cause: validation checks the container only
- confidence: sure

## A JSON-encoded legacy theme is ignored during migration
- where: packages/labkit/src/state/document.ts:114 (readLegacyDocument)
- scenario: A legacy adapter returns the JSON text `"dark"` for the theme bucket and initialMode is auto → workspaces, saves and layout are parsed, but the theme is compared as raw text. The fold saves auto and deletes the old theme key instead of carrying forward dark.
- evidence: read
- severity: low
- fix:
- size: line
- cause: theme bypasses legacy JSON parsing
- confidence: sure

## A fold publishes its completion marker before verifying the migrated records
- where: packages/labkit/src/state/openLabStore.ts:274 (writeConfirmed)
- scenario: An adapter silently drops trial:w1 during a legacy fold but accepts meta → readback fails and the old document is preserved, yet the next open sees meta and loads the incomplete set. The preserved trial should still be recovered from the old document.
- evidence: read
- severity: high
- fix:
- size: function
- cause: completion marker written before verification
- confidence: sure

## Migration readback rejects cyclic state that IndexedDB stored successfully
- where: packages/labkit/src/state/openLabStore.ts:276 (writeConfirmed)
- scenario: A version-3 IndexedDB document has a trial with structured-cloneable cyclic state → the new record reads back as a separate cyclic clone, which sameStored always treats as unequal. The first upgraded session disables persistence even though the fold succeeded, so its subsequent edits disappear on reload.
- evidence: read
- severity: medium
- fix: packages/storage/src/index.ts
- size: line
- cause: JSON comparison of structured-clone values
- confidence: sure

## A new lab can miss the trials already present when its first meta record arrives
- where: packages/labkit/src/state/labRecordReads.ts:110 (remoteState)
- scenario: Tab A persists a fresh lab's first trial and its meta in separate writes. Tab B opens after the trial lands but before meta lands → its cache holds the trial, but documentOfRecords returns null. When the meta notification arrives, Tab B applies only the mode and stays empty until the trial changes again or the page reloads.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts, packages/labkit/src/state/bindLabStore.ts
- size: design
- cause: transition from no meta never loads cached records
- confidence: sure

## A queued mode change can overwrite a newer lab's version marker
- where: packages/labkit/src/state/bindLabStore.ts:41 (bindLabStore)
- scenario: An old tab queues a mode change, then a newer tab's higher-version meta reaches it before its debounce expires → the cache delivers the incoming meta only to onOverruled. The lab listens only to applied changes, never stops writing, and flushes its older version marker over the newer one.
- evidence: read
- severity: high
- fix: packages/labkit/src/state/labRecordReads.ts
- size: function
- cause: version guard only sees applied record changes
- confidence: sure

## Legacy layout keys can alias another lab's current layout record
- where: packages/labkit/src/state/labRecords.ts:8 (labPrefix)
- scenario: Two lab keys are a:b and a%3Ab. The former's current layout record and the latter's legacy layout key are both lk:a%3Ab:layout. Folding the latter's loose keys can import and then delete the former's layout. Each lab should retain its own layout.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/openLabStore.ts, packages/labkit/src/state/helpers.ts
- size: design
- cause: encoded namespace overlaps raw legacy namespace
- confidence: sure

## A malformed undock entry can crash an otherwise readable trial
- where: packages/labkit/src/state/document.ts:167 (normalizeDocument)
- scenario: Reopen a lab with a valid trial and an undockedPanels entry whose value is null → normalization accepts the outer object, then useTrialPanels dereferences panel.trialId. The live remote reader accepts the same bad entry and can crash a previously working tab.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/labRecordReads.ts
- size: function
- cause: undock entries are cast without validation
- confidence: sure

## Discarded unreadable trials leave their order entries in memory
- where: packages/labkit/src/state/labRecordWrites.ts:67 (deleteDiscarded)
- scenario: A long-running lab repeatedly receives trials that its deserializer rejects, and the user discards each failed record → remoteTrial adds each ID to orderOf before hydration, while discard removes its stored records but leaves its order entry. The map keeps growing and each nextOrderIn scans all discarded entries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: discard path omits order-map cleanup
- confidence: sure

## Store edits triggered by a remote update can be dropped from persistence
- where: packages/labkit/src/state/bindLabStore.ts:37 (bindLabStore)
- scenario: Subscribe to the lab store and update another trial or the layout in response to a remote trial arriving → the subscriber runs synchronously inside store.setState and its nested write sees applyingRemote still true. The new value appears locally but never reaches records unless it is changed again.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a binding-wide remote flag also suppresses nested local edits
- confidence: sure

## Undo after an instrument upgrade can restore a config from the old schema
- where: packages/labkit/src/state/hydrate.ts:53 (hydrateTrials)
- scenario: Save a trial and its undo stack with config.gridSize, then reopen under an instrument that migrates that key to grid.size → the current config is migrated, but saved edit arguments still carry gridSize. Undo writes that old config back into the live trial. A config-dependent state deserializer also receives the old config when the saved edits are restored.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts, packages/labkit/src/trial/useRestoredHistory.ts, packages/labkit/src/trial/useTrialSnapshot.ts
- size: design
- cause: hydration skips the configs embedded in saved edits
- confidence: sure

## Remote resets leave the receiving tab's instrument undo stack active
- where: packages/labkit/src/state/labRecordReads.ts:36 (remoteTrial)
- scenario: Two tabs have the same mounted trial with instrument-owned undo. Tab A resets the trial and publishes a record with no saved own history → Tab B replaces the record under the same ID without announcing a restart, and the history restore hook skips the absent payload. Tab B can still undo into pre-reset state and serialize that stale history back into the trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts, packages/labkit/src/trial/useRestoredHistory.ts
- size: design
- cause: remote application handles history replacement but misses history removal
- confidence: sure

## A concurrent legacy fold can overwrite a trial edited after another tab finished migrating
- where: packages/labkit/src/state/openLabStore.ts:247 (foldOldStorage)
- scenario: Two tabs read the same legacy document. Tab B pauses after reading it while Tab A completes the fold and the user edits the trial. Tab B resumes and writes its stale copy directly through the adapter over the edited trial. Once a migration commits, another opener should use the current records rather than replay its old input.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: overlapping migrations have no ownership or commit check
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
