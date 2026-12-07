## Unmounting a loupe can leave its sampler selected
- where: packages/labkit/src/trial/loupeSwitch.ts:51 (createLabLoupeSwitch)
- scenario: Mount a shared sampler A, mount a different sampler B, then mount A again. Unmount the last registration. The eyedropper still reads A even though B is now the most recently mounted sampler.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/loupeSwitch.ts
- size: function
- cause: cleanup identifies registrations by callback identity
- confidence: sure

## Instrument render hooks run outside the trial providers
- where: packages/labkit/src/trial/trialContent.tsx:59 (renderTrialContent)
- scenario: Define an instrument whose render callback calls useTrialTitle and displays the result. It gets null even when the title bar shows a title. The same placement makes useTrialHistory and useTrialConfigChange called directly in the callback miss the trial's slots.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialContent.tsx, packages/labkit/src/trial/Trial.tsx
- size: design
- cause: instrument render executes in TrialRuntime before the returned providers are mounted
- confidence: sure

## Unmounting one history registration removes every registration of that source
- where: packages/labkit/src/trial/trialHistory.ts:119 (useMountedHistory)
- scenario: An editor and its auxiliary panel both pass the same stable history source to useTrialHistory. Hide the panel. Undo stops stepping the editor's history even though the editor remains mounted.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts
- size: function
- cause: cleanup filters by source identity instead of registration identity
- confidence: sure

## A layout-time config write misses the mounted instrument handler
- where: packages/labkit/src/trial/trialConfigChange.ts:23 (useTrialConfigChange)
- scenario: An instrument component registers useTrialConfigChange and its own useLayoutEffect initializes a setting via ctx.setConfig. The setting lands and can record undo, but its handler never gets the change because registration happens in the passive effect.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialConfigChange.ts
- size: line
- cause: registration runs after layout-time config writes
- confidence: sure

## History restore notifies subscribers before restoring its ordering stamps
- where: packages/labkit/src/trial/trialHistoryOf.ts:43 (trialHistoryOf)
- scenario: Subscribe to a wrapped history and restore a saved entry whose fractional undo stamp differs from its engine timestamp. The subscriber reads the engine timestamp or the old stamp for the reused entry ID. The wrapper changes the stamp after that notification and publishes no correction, so a subscriber caching the undo order keeps the wrong value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistoryOf.ts
- size: function
- cause: synchronous restore notification precedes stamp replacement
- confidence: sure

## An unstored Lab throws during server rendering
- where: packages/labkit/src/trial/trialHistory.ts:129 (useMountedHistory)
- scenario: Server-render a Lab without a storageKey. Its store opens synchronously and LabRuntime calls useTriallessHistory, which calls this hook even before any history mounts. React throws for the missing getServerSnapshot instead of rendering the lab. The trial's snapshot hook at line 152 has the same omission.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts
- size: function
- cause: history subscriptions omit server snapshots
- confidence: sure

## Reset and opening build state from pinned values for auto settings
- where: packages/labkit/src/trial/trialOps.ts:101 (addTrial), packages/labkit/src/trial/trialOps.ts:160 (resetTrial)
- scenario: Declare gap as f.number(12).auto(() => 24).initial(AUTO) and have initialState create a grid using config.gap. Opening or resetting builds the grid at 12, while the render context and settings show 24. The raw record needs to retain 12 for repinning, but initialization should read the same effective value as the instrument.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialOps.ts
- size: function
- cause: initialState receives raw config instead of resolved opening config
- confidence: sure

## Opening without a seed replaces non-record config defaults with an empty object
- where: packages/labkit/src/trial/trialOps.ts:100 (addTrial)
- scenario: Define a schema-free instrument with an array config defaulting to [1, 2] and initialState calling config.map. Add it without any config options. splitAutoSeed supplies an empty object even for an absent seed, and fillConfigDefaults treats that object as the whole replacement for the array, so initialization throws.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/trialOps.ts
- size: line
- cause: absent seed is passed to the merge as a present empty record
- confidence: sure

## Trial undo strips class prototypes from instrument state
- where: packages/labkit/src/trial/trialEditOp.ts:69 (trialEditOf), packages/labkit/src/trial/trialEditOp.ts:45 (trialEditOp)
- scenario: Use an instrument state class with a prototype method that the renderer calls, and provide working serialize and deserialize hooks. Make a state edit and undo it. The checkpoint and its replay both use structuredClone, so Undo installs a plain object and the renderer's method call throws. The same replay step strips the prototype from checkpoints that deserialization already rebuilt after a reload.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialEditOp.ts, packages/labkit/src/trial/useTrialSnapshot.ts, packages/labkit/src/state/savedUndo.ts
- size: design
- cause: snapshot and replay bypass instrument state codecs
- confidence: sure

## A cloned trial shares its reset seed with the source
- where: packages/labkit/src/trial/trialOps.ts:130 (cloneTrial)
- scenario: Open a trial with a Date in its config seed, then clone it. Reset the clone and change the Date it received with setTime. Resetting the original now uses the modified Date too because the clone kept the source's configSeed by reference and resetting reads the Date leaf straight from it.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/trialOps.ts
- size: line
- cause: clone copies live config but shares configSeed
- confidence: sure

## A trial without a job still advertises the job property
- where: packages/labkit/src/trial/renderContext.ts:55 (createRenderContext)
- scenario: An instrument uses Object.hasOwn(ctx, 'job') to select its progress UI because the RenderContext contract says the property is present only for instruments declaring a job. A trial with no job takes that branch with an undefined handle.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/renderContext.ts
- size: line
- cause: optional job field is emitted unconditionally
- confidence: sure

## Remounting the lab loupe silently re-arms the trial eyedropper
- where: packages/labkit/src/trial/loupeSwitch.ts:90 (useLoupeSwitch)
- scenario: Turn on Eyedropper, set the lab's loupe prop to false, then enable the loupe again without remounting the trial. The toolbar disappears during the gap, but the retained dropper state causes the next click on the stage to pick a color without the user turning Eyedropper back on.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/loupeSwitch.ts
- size: function
- cause: local dropper state outlives the loupe registration
- confidence: sure

## A layout-time settings edit goes onto the wrong history
- where: packages/labkit/src/trial/trialHistory.ts:99 (useTrialHistory)
- scenario: An instrument mounts its own history and sets an initial config value in a later useLayoutEffect in the same component. The write sees no mounted history yet, so it records a trial snapshot. When the passive effect registers the instrument history, the Undo button switches to that history and the initialization edit is unreachable.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts
- size: line
- cause: history registration runs after layout-time edits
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

<!-- done: 13 findings, files read: 10 -->
