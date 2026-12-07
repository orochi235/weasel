## The eyedropper rearms when a loupe returns
- where: packages/labkit/src/trial/loupeSwitch.ts:90 (useLoupeSwitch)
- scenario: Turn on the Eyedropper, then remove the lab's loupe and mount it again while keeping the trial alive. The toolbar disappears temporarily, but its dropper state survives. The next stage click can pick a color instead of performing the normal stage action even though the user has not opted back in.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dropper state outlives loupe availability
- confidence: sure

## Unmounting a loupe can leave the wrong sampler in charge
- where: packages/labkit/src/trial/loupeSwitch.ts:51 (createLabLoupeSwitch)
- scenario: Mount three loupe registrations with samplers A, B, A in that order, reusing the same A callback. Unmount only the last registration. Picks still call A because cleanup removes the first occurrence, although B is now the most recently mounted sampler.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup keyed by callback instead of registration
- confidence: sure

## A config write in a layout effect skips its config-change handler
- where: packages/labkit/src/trial/trialConfigChange.ts:23 (useTrialConfigChange)
- scenario: A trial body calls useTrialConfigChange to update its derived data and calls ctx.setConfig from a layout effect on first mount. The config write lands before the handler's passive effect registers it, so the derived data is left at its old value and the history entry captures only the settings change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handler registration is deferred until passive effects
- confidence: sure

## Hooks called directly in instrument render cannot read the trial providers
- where: packages/labkit/src/trial/trialContent.tsx:59 (renderTrialContent)
- scenario: An instrument uses the documented ability to call hooks in render and calls useTrialTitle or useTrialConfigChange there. The call runs inside TrialRuntime before it returns the provider tree. The title resolves to the outer title or null, and the handler never registers with the current trial. Calling the same hooks in a returned child component reaches the intended providers.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialBody.tsx, packages/labkit/src/trial/Trial.tsx
- size: design
- cause: instrument render runs above its own context providers
- confidence: sure

## Unmounting one history registration removes other registrations of the same source
- where: packages/labkit/src/trial/trialHistory.ts:119 (useMountedHistory)
- scenario: Two child components hand over the same shared history via useTrialHistory. Hide one child while leaving the other mounted. Cleanup filters out both registrations, making toolbar undo and config recording fall back to trial snapshots even though the remaining child still offers its history.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup removes every registration with the same source identity
- confidence: sure

## A layout-effect settings write goes to the snapshot stack before the instrument history registers
- where: packages/labkit/src/trial/trialHistory.ts:99 (useTrialHistory)
- scenario: A body hands over its own history and uses a layout effect on mount to initialize a setting through ctx.setConfig. The trial records a fallback snapshot while current() still returns null. Once the passive effect mounts the source, the toolbar steps the instrument history and the initialization entry is inaccessible through it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: history registration is deferred until passive effects
- confidence: sure

## Opening and resetting a trial initialize its state from unresolved Auto values
- where: packages/labkit/src/trial/trialOps.ts:101 (addTrial), packages/labkit/src/trial/trialOps.ts:160 (resetTrial)
- scenario: Give an instrument a gap default of 12 and an Auto resolver of width / 24. Open with width 432 and gap set to AUTO, and let initialState cache the gap in a layout. State is built with 12 while render reads 18. Reset rebuilds the same mismatched layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initialState receives raw config while render receives resolved config
- confidence: sure

## The README's Auto seed example silently opens a pinned trial
- where: packages/labkit/src/trial/trialOps.ts:98 (addTrial)
- scenario: Follow the Auto example in packages/labkit/README.md and call the lab command as addTrial('demo', { gap: AUTO }). The options type rejects the literal in TypeScript. In JavaScript the implementation only reads options.config, so gap stays at its pinned default. The working form is addTrial('demo', { config: { gap: AUTO } }).
- evidence: read
- severity: low
- fix: packages/labkit/README.md
- size: line
- cause: example omits the config option wrapper
- confidence: sure

## Trial undo loses instrument state prototypes despite custom serialization
- where: packages/labkit/src/trial/trialEditOp.ts:69 (trialEditOf), packages/labkit/src/trial/trialEditOp.ts:45 (trialEditOp)
- scenario: Use a class instance as instrument state, with serialize and deserialize hooks that preserve the class across reloads. A state or settings edit takes a snapshot with structuredClone, which turns the instance into a plain object. Undo installs that object as state and the instrument's next method call fails. A state object containing a function instead throws while the snapshot is taken and blocks the edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: history snapshots bypass instrument serializers
- confidence: sure

## Clone loses instrument state prototypes despite custom serialization
- where: packages/labkit/src/trial/trialOps.ts:133 (cloneTrial)
- scenario: Clone a trial whose state is a class instance and whose instrument can serialize and deserialize it. The copied instance is a plain object, so the clone can fail on its first render when it calls a state method. If the state holds a function that the instrument serializer normally strips, Clone throws before creating a trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/storeCommands.ts
- size: function
- cause: cloning state bypasses instrument serializers
- confidence: sure

## A trial opened without a seed drops a non-record default config
- where: packages/labkit/src/trial/trialOps.ts:100 (addTrial)
- scenario: An instrument uses defaultConfig: () => 4 and initialState: count => Array(count).fill(0), with no controls schema. Calling addTrial without a seed passes an empty object to fillConfigDefaults, which replaces the numeric default. The opening state becomes an array containing that object. Reset passes the actual number and produces four zeros.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing seed is converted into a real empty object overlay
- confidence: sure

## An Auto seed can remove a required value from a field that never opted in
- where: packages/labkit/src/trial/trialOps.ts:84 (openingAutoPaths)
- scenario: Seed AUTO at a color field that has a default and does not declare auto. Opening adds the color to the auto paths without checking the schema. Config resolution drops the stored default and finds no auto replacement, so a renderer that expects the required color receives undefined.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seed auto paths bypass field eligibility checks
- confidence: sure

## Saving a guide step can prevent an instrument history from restoring
- where: packages/labkit/src/trial/trialHistoryOf.ts:39 (trialHistoryOf)
- scenario: Mount trialHistoryOf(createHistory(null)) on a trial with rulers and default undo, edit a setting, place a guide, then reload the persisted lab. The adapter serializes the named guide op although the guide itself is session-only. The trial's rebuilder knows only trial edit ops, and History.restore defaults to strict recovery. It throws on the guide op and never restores the valid settings step.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts
- size: function
- cause: the adapter saves session-only operations without filtering
- confidence: sure

## Restored history subscribers see stale step timestamps
- where: packages/labkit/src/trial/trialHistoryOf.ts:43 (trialHistoryOf)
- scenario: Subscribe to the adapter and read undoStamp inside the listener. Restore a history with a saved fractional stamp for its top entry. History.restore notifies synchronously before restoreStamps installs the saved map, so the listener reads the old stamp for a reused ID or the whole-millisecond timestamp. There is no second notification with the correct ordering.
- evidence: read
- severity: low
- fix:
- size: function
- cause: restore publishes the stacks before it restores the timestamps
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
