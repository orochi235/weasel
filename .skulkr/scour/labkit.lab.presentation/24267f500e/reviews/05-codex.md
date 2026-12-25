## Presenting an outer lab hides chrome inside nested labs
- where: packages/labkit/src/lab/presentation.less:23 (presentation rules)
- scenario: Present an instrument that renders a nested Lab in its stage → the outer presentation's descendant selectors hide the inner lab's header and footer even when the inner lab is in workspace mode. Those controls are part of the outer trial's rendered content and should remain visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: presentation selectors cross nested lab boundaries
- confidence: sure

## Inline commands in a framed page send their state to the wrong window
- where: packages/labkit/src/lab/presentationMessages.ts:157 (usePresentationMessages)
- scenario: An application running in an iframe mounts a Lab inline and uses the documented window.postMessage query. The lab accepts the same-window command, then sends its answer only to the parent. The application listening on its own window never receives the reply.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: command source is ignored when choosing the reply destination
- confidence: sure

## A failed presented seed leaves a stored lab registered as open
- where: packages/labkit/src/lab/openLab.ts:153 (openStoredLab)
- scenario: A stored lab opens with a presentation seed and the instrument's state initializer throws → the promise rejects after heldOpen registered the record cache, and the caller never gets its close function. Subsequent opens still flush the abandoned cache.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing cleanup on initialization failure
- confidence: sure

## A snapshot load can miss the replacement clock
- where: packages/labkit/src/lab/snapshotCommands.ts:56 (snapshotCommands.loadSnapshot)
- scenario: Save a snapshot of a seekable clock, then switch the instrument's config to a nonseekable clock and advance it. Load the snapshot to restore the seekable config → the command applies holdPosition to the old nonseekable handle, where it does nothing. useTrialClockSetup then remakes the clock from the standing position of the old handle. The new seekable clock should pause at the saved playhead.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: clock restoration targets the pre-load handle
- confidence: sure

## Loading a snapshot leaves a live nonseekable clock running at its old position
- where: packages/labkit/src/lab/snapshotCommands.ts:60 (snapshotCommands.loadSnapshot)
- scenario: Save a snapshot from a playing nonseekable clock with a declared step, let it advance, then load the snapshot without changing the clock declaration. The trial state rewinds while holdPosition leaves the clock's elapsed time and playing rate alone. The snapshot command promises a paused clock at the saved position, which requires restarting and replaying this kind of clock.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/runTo.ts
- size: design
- cause: load uses a seek-only hold for every clock
- confidence: sure

## Presentation readiness checks a different config than clock registration
- where: packages/labkit/src/lab/presentation.tsx:131 (useLabPresentation)
- scenario: An instrument's clock factory returns a clock only when an auto-resolved config flag is enabled. If the stored value is true and the schema now resolves it to false, Trial passes false to the factory and registers no clock, while the presentation checks the stored true. The host waits forever for the opening state instead of receiving clock:false.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: independent clock detection uses unresolved config
- confidence: sure

## Snapshot save can persist an automatic duration as a manual clock override
- where: packages/labkit/src/lab/snapshotCommands.ts:43 (snapshotCommands.saveSnapshot)
- scenario: An instrument declares its duration from a schema-resolved auto config field whose stored value differs. Saving uses the declaration under the stored value and records the live duration as an override, whereas the clock's ordinary writer uses its resolved declaration. On a later reopen with a new auto duration, the saved override can keep the old duration.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: snapshot and ordinary clock persistence use different declarations
- confidence: sure

## A seed with no instrument fails when the opening list is empty
- where: packages/labkit/src/lab/openLab.ts:68 (seedPresentedTrial)
- scenario: Render a presented Lab with instruments, opening={[]}, and a seed that supplies config but omits instrument. The documented default has no candidate, so the code fabricates an empty instrument name and addTrial throws a missing-instrument error. The seed options need to require an instrument in this case or handle the absence of a candidate before calling addTrial.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/labProps.ts
- size: design
- cause: empty opening list falls back to an invalid instrument name
- confidence: sure

## A trial and an undocked panel can overwrite each other's persisted extents
- where: packages/labkit/src/lab/workspaceStore.ts:25 (layoutKeyOf)
- scenario: Render a Workspace with a trial id lk-panel-inspector and a tile panel with key inspector. Their grid nodes have distinct ids, but layout reporting writes both extents under lk-panel-inspector. Reloading applies whichever extent was written last to both tiles.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/storeCommands.ts
- size: design
- cause: node namespaces are flattened into overlapping layout keys
- confidence: sure

## Still readiness stays set when the presented clock arrives later
- where: packages/labkit/src/lab/still.ts:104 (useStill)
- scenario: Mount a still whose instrument initially returns no clock and whose config later enables one. The lab completes its three-frame wait and gets the ready class. When the clock registers, it is moved to the capture position but the ready class remains set while its new frame is still pending. Readiness should cover the frame drawn at the new clock position.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/presentation.tsx
- size: function
- cause: readiness only tracks the first frame wait
- confidence: sure

## The first ignored seek can stop automatic replay
- where: packages/labkit/src/lab/presentationMessages.ts:125 (run)
- scenario: A host sends a seek command to a presented nonseekable clock while its transport still offers automatic replay. run marks the transport touched, then seek does nothing because scrubbing is disabled. The replay policy treats the ignored command as a manual operation and stops replaying the run.
- evidence: read
- severity: low
- fix:
- size: line
- cause: interaction is marked before checking whether seek applies
- confidence: sure

## Files read

packages/labkit/src/lab/openLab.ts
packages/labkit/src/lab/owningTrial.ts
packages/labkit/src/lab/panelHost.ts
packages/labkit/src/lab/presentation.less
packages/labkit/src/lab/presentation.tsx
packages/labkit/src/lab/presentationMessages.ts
packages/labkit/src/lab/registerActions.ts
packages/labkit/src/lab/snapshotCommands.ts
packages/labkit/src/lab/still.ts
packages/labkit/src/lab/storeCommands.ts
packages/labkit/src/lab/tileChrome.tsx
packages/labkit/src/lab/trialless.ts
packages/labkit/src/lab/useFocusPick.ts
packages/labkit/src/lab/workspaceStore.ts

<!-- done: 11 findings, files read: 14 -->
