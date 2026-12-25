## Returning a shared setting to its starting value leaves a no-op undo step
- where: packages/labkit/src/trial/useConfigWrites.ts:137 (useConfigWrites)
- scenario: Draft a config slider backed by the lab's over settings away from its initial value and release back at that value. The first draft records a custom op and the later writes share the gesture, but the shared path bypasses take-back and the custom op has no baseline for it. Undo still offers a step that leaves the setting where it was. The same gesture on a local config field without instrument history removes its step.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/useWriteGestures.ts, packages/labkit/src/trial/writeGesture.ts
- size: design
- cause: gesture baseline excludes shared config ops
- confidence: sure

## A shared config gesture loses its undo grouping when a handler writes to the instrument history
- where: packages/labkit/src/trial/useConfigWrites.ts:91 (useOverWrite)
- scenario: An instrument uses a batched scene history and a config-change handler that edits the scene when a shared slider moves. Each slider draft saves the gesture version before the batch closes. The batch advances the instrument history's undo stamp, so the next draft fails the version check and starts a new step. One drag produces separate Undo steps.
- evidence: read
- severity: medium
- size: function
- cause: gesture version captured before the shared write batch commits
- confidence: sure

## An identity state updater creates an undo entry and clears redo
- where: packages/labkit/src/trial/useStateWrites.ts:40 (setState)
- scenario: After Undo, an instrument calls setState(prev => prev) when a conditional UI action has nothing to change, such as removing an already absent selection. The store correctly keeps the original state, but setState has already captured a snapshot and invalidated Redo. The identical updater sent through draftState creates no entry.
- evidence: read
- severity: medium
- size: function
- cause: snapshot taken before checking the updater result
- confidence: sure

## Replacing an instrument can leave its trial on a tool the replacement lacks
- where: packages/labkit/src/trial/useTrialTool.ts:28 (useTrialTool)
- scenario: Select a drawing tool in an instrument, then replace the instrument in place as allowed by Instrument.render. If the new instrument also declares tools but has different ids, the old id still wins over the replacement's initial tool and is exposed to both the renderer and the rail. The trial should select a tool available in the replacement.
- evidence: read
- severity: medium
- size: line
- cause: saved tool id accepted without checking the current tool list
- confidence: sure

## Replacing a watched instrument leaves its missing-camera badge on the replacement
- where: packages/labkit/src/trial/useOrbitView.tsx:96 (TrialOrbitProvider)
- scenario: A raw WebGL renderer enables depth testing and the provider records the missing-camera warning. Replace the instrument in place with a 2D instrument that also leaves orbit undeclared. The replacement inherits the old missing-camera badge even though it draws no 3D. The sticky result is documented for a renderer with no stop signal, while the provider can observe this instrument replacement.
- evidence: read
- severity: low
- size: function
- cause: detected renderer state has no instrument identity
- confidence: sure

## A canvas first detected in an orbit-enabled trial cannot warn after moving to an undeclared trial
- where: packages/labkit/src/trial/watch3d.ts:72 (depthFound)
- scenario: In a lab where the development watcher is already installed, a reusable WebGL canvas enables depth testing inside a trial that declares orbit. findTrial reports success even though that trial has no watch subscriber. Reuse the same canvas in a trial with no orbit and enable depth testing there. The per-canvas seen entry suppresses the new trial's warning.
- evidence: read
- severity: low
- size: function
- cause: depth detection is consumed by any trial ancestor and cached by canvas alone
- confidence: sure

## A replaced job can still fold results into the replacement instrument's state
- where: packages/labkit/src/trial/useTrialJob.ts:26 (useTrialJob)
- scenario: Swap an instrument while its async job is awaiting an item, with both instrument renderers using the same hook order. The replacement commits with a new capability and epoch, but those only cancel the old token in useJob's passive effect. If the queued item resolves between commit and that effect, the old fold still passes its token check and writes into the trial now owned by the new instrument.
- evidence: read
- severity: medium
- fix: packages/labkit/src/job/useJob.ts
- size: function
- cause: capability change invalidates the old token in a passive effect
- confidence: likely

## Shared config writes skip the instrument's onConfigChange callback
- where: packages/labkit/src/trial/useConfigWrites.ts:137 (useConfigWrites)
- scenario: An instrument draws its config over an app preference schema and uses onConfigChange to update derived state when a setting changes. Change a shared setting using the trial's params. The shared path writes the preference and invokes registered descendant handlers, then returns before the instrument callback, so derived state remains stale. TrialWrites documents the callback for setConfig and routes shared paths through the same write API.
- evidence: read
- severity: medium
- size: function
- cause: shared write returns before the instrument callback
- confidence: sure

## Files read
packages/labkit/src/trial/useConfigWrites.ts
packages/labkit/src/trial/useKeptMarks.ts
packages/labkit/src/trial/useOrbitView.tsx
packages/labkit/src/trial/useOverWrites.ts
packages/labkit/src/trial/useRestoredHistory.ts
packages/labkit/src/trial/useRuntimeSections.tsx
packages/labkit/src/trial/useStateWrites.ts
packages/labkit/src/trial/useTargetCanvas.ts
packages/labkit/src/trial/useTrialBody.tsx
packages/labkit/src/trial/useTrialCamera.tsx
packages/labkit/src/trial/useTrialChromeContext.ts
packages/labkit/src/trial/useTrialClock.ts
packages/labkit/src/trial/useTrialConfig.ts
packages/labkit/src/trial/useTrialContributions.ts
packages/labkit/src/trial/useTrialDragDrop.tsx
packages/labkit/src/trial/useTrialDrawing.ts
packages/labkit/src/trial/useTrialEdits.ts
packages/labkit/src/trial/useTrialJob.ts
packages/labkit/src/trial/useTrialLayerStack.tsx
packages/labkit/src/trial/useTrialLayers.ts
packages/labkit/src/trial/useTrialMarks.ts
packages/labkit/src/trial/useTrialOrbit.ts
packages/labkit/src/trial/useTrialPanels.ts
packages/labkit/src/trial/useTrialSnapshot.ts
packages/labkit/src/trial/useTrialTool.ts
packages/labkit/src/trial/useTrialToolSlot.ts
packages/labkit/src/trial/useTrialUndo.ts
packages/labkit/src/trial/useTrialWrites.ts
packages/labkit/src/trial/useViewPlacement.ts
packages/labkit/src/trial/useWriteGestures.ts
packages/labkit/src/trial/watch3d.ts
packages/labkit/src/trial/writeGesture.ts
<!-- done: 8 findings, files read: 32 -->
