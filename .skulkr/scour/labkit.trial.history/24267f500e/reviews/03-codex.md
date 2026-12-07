## Unmounting a loupe can leave its sampler active over a newer lens
- where: packages/labkit/src/trial/loupeSwitch.ts:51 (createLabLoupeSwitch)
- scenario: Mount sampler A, mount B, then mount a second lens using the same sampler function A. Unmount the second A. The switch removes the first A by function identity, so the eyedropper still calls A. It should call B, the most recently mounted surviving sampler.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sampler identity used as mount identity
- confidence: sure

## Repeating loupe cleanup can hide the toolbar while a lens is still mounted
- where: packages/labkit/src/trial/loupeSwitch.ts:49 (createLabLoupeSwitch)
- scenario: Mount two lenses with different samplers, then call the first lens's release twice, for example once on explicit disposal and once on scope cleanup. The second call removes the remaining sampler via splice(-1, 1) and decrements the mount count to zero, hiding the toolbar and disabling the remaining lens. Releasing the same registration again should leave the other lens active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup has no per-mount guard
- confidence: sure

## Hooks called directly from instrument render miss the enclosing trial
- where: packages/labkit/src/trial/trialContent.tsx:59 (renderTrialContent)
- scenario: Call useTrialHistory or useTrialConfigChange directly in the instrument's render callback, which renderTrialContent explicitly allows to use hooks. All camera branches call render on TrialRuntime before its TrialBodyScope providers, so the hooks see no trial slot and register nothing. In a nested lab they can instead see an ancestor's slot. The render callback should run under the current trial's providers.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialBody.tsx, packages/labkit/src/trial/Trial.tsx
- size: design
- cause: render callback invoked above its context providers
- confidence: sure

## Replacing an instrument can change the enclosing trial's hook order
- where: packages/labkit/src/trial/trialContent.tsx:68 (renderTrialContent)
- scenario: Open a trial on an instrument whose render calls useState, then replace the instrument definition through setInstruments with the same name and a render that returns JSX without hooks. The existing trial keeps its id and React instance. Its own hook sequence changes because render was called inline, so React reports a hook-order error instead of displaying the replacement.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialBody.tsx, packages/labkit/src/trial/Trial.tsx
- size: design
- cause: instrument-specific hooks share the runtime's hook list
- confidence: sure

## Unmounting one consumer unregisters histories still mounted by others
- where: packages/labkit/src/trial/trialHistory.ts:119 (useMountedHistory)
- scenario: Two sibling components hand over a shared history source and one unmounts. Its cleanup filters out both registrations. The trial stops stepping that history and starts snapshotting its own state even though the other component still provides the history.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup removes all registrations for the same source
- confidence: sure

## Adding a trial replaces non-record defaults with an empty object
- where: packages/labkit/src/trial/trialOps.ts:100 (addTrial)
- scenario: Define an instrument with defaultConfig returning a number or an array and open it without options.config. The absent seed is turned into a truthy empty object, which fillConfigDefaults takes wholesale when the default is not a plain record. initialState receives that object instead of its declared default, and Reset can subsequently give the same trial the real default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: omitted seed normalized to a present object
- confidence: sure

## A config-change handler misses writes to settings shared through over
- where: packages/labkit/src/trial/trialConfigChange.ts:15 (useTrialConfigChange)
- scenario: Register a handler that updates instrument data when a setting changes, then write a schema path backed by the lab's over config through ctx.setConfig. The over branch in useTrialWrites writes the lab value and returns before invoking any handlers. The hook promises to run for each settings write, so the shared setting changes while the instrument data still reflects the previous value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialWrites.ts
- size: function
- cause: shared settings bypass handler dispatch
- confidence: sure

## A guide edit can prevent an instrument history from restoring
- where: packages/labkit/src/trial/trialHistoryOf.ts:39 (trialHistoryOf)
- scenario: Mount trialHistoryOf on an instrument that offers rulers and uses default undo events. Place a guide and reopen the saved trial. The guide op is recorded onto the mounted history and serialized with its name, but the trial's rebuild function only knows trial edits. Strict History.restore throws on that guide op. The adapter should omit session-only steps so the remaining history restores.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts
- size: function
- cause: attached history bypasses session-op filtering
- confidence: sure

## Restoring a history notifies subscribers before its ordering stamps are restored
- where: packages/labkit/src/trial/trialHistoryOf.ts:43 (trialHistoryOf)
- scenario: Subscribe to the source and read undoStamp in the callback, then restore a snapshot whose top step has a fractional stamp. History.restore publishes the new stack synchronously while the adapter still has the old stamp map, so the callback reads a previous stamp for a reused id or the raw whole-millisecond timestamp. The correct stamp is installed afterward without notification. Subscribers that compare it with a mark's timestamp can act on the wrong edit order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stack and stamp restoration are published separately
- confidence: sure

## Repeated unsubscription can stop stamping for live history subscribers
- where: packages/labkit/src/trial/trialHistoryOf.ts:30 (trialHistoryOf)
- scenario: Subscribe two listeners to a history, then release the first subscription twice. Underlying emitter cleanup is idempotent, but the wrapper decrements its count both times and stops its history observer. New edits then use the raw timestamp while the other subscriber is still active, so edits sharing a millisecond can be ordered incorrectly against marks.
- evidence: read
- severity: low
- fix:
- size: line
- cause: subscription count decremented on repeated release
- confidence: sure

## A restored edit cannot undo a state change from undefined
- where: packages/labkit/src/trial/trialEditOp.ts:45 (trialEditOp)
- scenario: Start a trial with undefined state, set it to a value, and reload from JSON storage before undoing. JSON omits before.state. The rebuilt op passes before to writeTrialEdit, whose state-presence test now treats the edit as settings-only even though args.fields is edit. Undo leaves the current value in place. The same issue affects redo to an undefined after.state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: serialized property presence used instead of edit discriminator
- confidence: sure

## Capturing undo can corrupt state with a custom prototype
- where: packages/labkit/src/trial/trialEditOp.ts:69 (trialEditOf)
- scenario: Keep an instance of a class in instrument state and supply serialize and deserialize hooks for storage. Make an ordinary state change and Undo. structuredClone captures the instance as a plain object, so the restored state has no prototype methods. If the instance instead has a function-valued own property, capturing the step throws before the state change. The trial's serializer is only used later for persisted history and cannot protect the live snapshot.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialSnapshot.ts, packages/labkit/src/state/savedUndo.ts
- size: design
- cause: raw structured clone used for instrument-defined state
- confidence: sure

## Cloned trials share nested annotations and the reset seed
- where: packages/labkit/src/trial/trialOps.ts:130 (cloneTrial)
- scenario: Clone a trial opened with a nested config seed, with an annotation document holding mark data. The clone has its own current config, state, and view, but retains the original's configSeed and nested annotation data by reference. Mutating a nested value on the clone's record changes what the original resets to or what its document contains. A deep copy should own those values.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remaining persisted record fields are shallow copied
- confidence: sure

## Initial state is built from pinned defaults even when a trial opens in auto mode
- where: packages/labkit/src/trial/trialOps.ts:101 (addTrial)
- scenario: Define a count setting with a pinned default of 10 and an auto resolver that returns 50. Open with that setting seeded to AUTO, and let initialState build a list of the requested length. The state starts with 10 items because initialState reads the raw stored config, while the first render sees count 50. Reset has the same mismatch because it also builds state before applying the opening auto paths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial state receives unresolved config
- confidence: sure

## Files read

packages/labkit/src/trial/loupeSwitch.ts
packages/labkit/src/trial/renderContext.ts
packages/labkit/src/trial/trialConfigChange.ts
packages/labkit/src/trial/trialContent.tsx
packages/labkit/src/trial/trialEdit.ts
packages/labkit/src/trial/trialEditOp.ts
packages/labkit/src/trial/trialHistory.ts
packages/labkit/src/trial/trialHistoryOf.ts
packages/labkit/src/trial/trialOps.ts
packages/labkit/src/trial/trialTitle.ts

<!-- done: 14 findings, files read: 10 -->
