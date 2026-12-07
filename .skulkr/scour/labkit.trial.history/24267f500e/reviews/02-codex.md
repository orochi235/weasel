## An eyedropper rearms itself when the lab loupe returns
- where: packages/labkit/src/trial/loupeSwitch.ts:90 (useLoupeSwitch)
- scenario: Turn on Eyedropper, disable the lab's loupe preset, and reenable it with the trial still mounted. The next stage click is captured for color picking even though the last loupe going away is supposed to turn the toggles off.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/loupeSwitch.ts
- size: function
- cause: eyedropper state survives loupe teardown
- confidence: sure

## Unmounting a shared sampler registration changes which remaining sampler wins
- where: packages/labkit/src/trial/loupeSwitch.ts:51 (createLabLoupeSwitch)
- scenario: Register a reusable sampler A, a different sampler B, and then A again. Clean up the newest registration. The switch keeps sampling A because indexOf removes the oldest registration, even though B is now the newest surviving registration.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/loupeSwitch.ts
- size: function
- cause: callback identity substituted for registration identity
- confidence: sure

## Hooks in the instrument render callback miss the trial providers
- where: packages/labkit/src/trial/trialContent.tsx:59 (renderTrialContent)
- scenario: An instrument calls useTrialConfigChange directly in its render callback to apply a setting to its scene. TrialRuntime invokes the callback before rendering TrialBodyScope, so the hook sees no config-change slot and the setting never reaches the scene. The same call placement leaves useTrialHistory without the trial's slot and useTrialTitle without the trial's title. A component returned by the callback can see those providers.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/Trial.tsx, packages/labkit/src/trial/useTrialBody.tsx
- size: design
- cause: callback executed above its context providers
- confidence: sure

## A setting written during layout is missed by the config-change hook
- where: packages/labkit/src/trial/trialConfigChange.ts:23 (useTrialConfigChange)
- scenario: A body component registers a config-change handler and then calls ctx.setConfig during its initial layout effect to initialize a setting measured from the host. The write lands while the handler list is still empty because registration waits for the passive effect. The setting is stored but its derived edit never runs.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialConfigChange.ts
- size: line
- cause: passive registration occurs after layout writes
- confidence: sure

## Undo snapshots strip class state even for an instrument with a serializer
- where: packages/labkit/src/trial/trialEditOp.ts:69 (trialEditOf)
- scenario: An instrument uses a class instance for state and supplies serialize and deserialize to round-trip it. After a config change and Undo, the restored state is a plain object because the in-memory snapshot and its write-back both use structuredClone. A render calling a method on that state throws.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialSnapshot.ts
- size: design
- cause: generic cloning bypasses the instrument state codec
- confidence: sure

## Unmounting one view detaches the history still mounted by another
- where: packages/labkit/src/trial/trialHistory.ts:119 (useMountedHistory)
- scenario: Two components call useTrialHistory with the same shared source. Hide one component. Its cleanup filters out both registrations, so the remaining view's edits stop participating in trial Undo and Redo even though that view still supplies the history.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts
- size: function
- cause: removal keyed by source identity
- confidence: sure

## Adding a trial replaces non-record config defaults with an empty object
- where: packages/labkit/src/trial/trialOps.ts:100 (addTrial)
- scenario: Define an instrument with defaultConfig returning a Map and initialState reading config.get('count'). Add it with no seed. splitAutoSeed still returns an empty object, which fillConfigDefaults treats as the supplied value over the Map default. initialState throws because it receives an object without get. Reset's seedless path would retain the Map.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialOps.ts
- size: line
- cause: absent seed converted into an explicit object override
- confidence: sure

## Add and Reset initialize state with pinned defaults for auto settings
- where: packages/labkit/src/trial/trialOps.ts:101 (addTrial)
- scenario: A window size defaults to 10, its starting-auto resolver returns 20, and initialState allocates a buffer of the configured size. Add or Reset allocates 10 slots. The first render reads size 20 because useTrialConfig resolves the auto path, leaving the state and the first rendered config out of sync.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialOps.ts
- size: function
- cause: initialState receives raw config while render receives resolved config
- confidence: sure

## A session-only guide edit prevents the instrument history from reloading
- where: packages/labkit/src/trial/trialHistoryOf.ts:39 (trialHistoryOf)
- scenario: A canvas with rulers uses trialHistoryOf for its instrument history. Edit a setting, place a guide, and reload the lab. The adapter saves the labkit:trialGuides entry, but the trial's rebuild function only recognizes labkit:trialEdit. Strict History.restore throws on the guide instead of restoring the persistent settings history and leaving the session-only guide behind.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts
- size: function
- cause: instrument history serialization bypasses session-step filtering
- confidence: sure

## Server rendering the history hooks throws before any history is mounted
- where: packages/labkit/src/trial/trialHistory.ts:129 (useMountedHistory)
- scenario: Server-render a component tree using the lab's trialless history slot. It calls useMountedHistory even with an empty slot. React requires getServerSnapshot on the server and the hook omits it, so renderToString throws. useHistoryVersion has the same omission for the regular trial path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts
- size: line
- cause: missing server snapshots
- confidence: sure

## Cloning a trial strips the instrument state's class methods
- where: packages/labkit/src/trial/trialOps.ts:133 (cloneTrial)
- scenario: Clone an instrument whose state is a class instance and whose serialize and deserialize hooks can round-trip that instance. Clone uses structuredClone directly, which creates a plain object. The clone fails when the instrument renders by calling a state method.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/storeCommands.ts
- size: function
- cause: clone bypasses the instrument state codec
- confidence: sure

## The render context has a job property for instruments without jobs
- where: packages/labkit/src/trial/renderContext.ts:55 (createRenderContext)
- scenario: An instrument without a job checks for the documented optional property with Object.hasOwn(ctx, 'job') to decide whether to render job controls. The test returns true and the controls receive undefined, because the context always adds the property.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/renderContext.ts
- size: line
- cause: unconditional optional property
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
<!-- done: 12 findings, files read: 10 -->
