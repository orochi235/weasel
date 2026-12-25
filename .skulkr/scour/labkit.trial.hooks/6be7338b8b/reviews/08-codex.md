## A committed shared setting can remain stale in a trial's undo recorder
- where: packages/labkit/src/trial/useOverWrites.ts:44 (useOverWrites)
- scenario: Trial A sets a shared size from 10 to 20. After that commits, the app's preferences dialog sets it back to 10 without A reading it in between. A's next write of 20 is skipped because its pending entry still reports 20. A write of 30 instead snapshots 20 as its undo value, even though the displayed and committed value was 10.
- evidence: read
- severity: medium
- size: design
- cause: pending values are retired only by reads that observe a different value from the original base
- confidence: sure

## Writing a shared setting skips the instrument's onConfigChange callback
- where: packages/labkit/src/trial/useConfigWrites.ts:135 (useConfigWrites)
- scenario: An instrument draws its config over a shared numeric preference and uses onConfigChange to rebuild derived state when a setting changes. Its setConfig call on that preference updates the lab and notifies mounted handlers, then returns before the instrument callback. A write to an owned setting invokes the callback as documented.
- evidence: read
- severity: medium
- size: function
- cause: shared-setting branch bypasses the instrument callback
- confidence: sure

## A shared preference draft can split into multiple undo steps on scene history
- where: packages/labkit/src/trial/useConfigWrites.ts:91 (useOverWrite)
- scenario: An instrument with scene-backed trial history drafts a shared numeric preference. The first draft records its gesture inside the history batch, before the batch publishes its new undo stamp. The next draft sees a different version and allocates a new gesture and coalesce key. Undo takes back only the last part of the drag.
- evidence: read
- severity: medium
- size: function
- cause: gesture version captured before the scene batch closes
- confidence: sure

## Leaving presentation can undo a camera reset
- where: packages/labkit/src/trial/useViewPlacement.ts:96 (useViewPlacement)
- scenario: Pan a stage away from its fitted view, present it, then invoke Reset. Reset places the stage at home in the presentation viewport. On leaving presentation, the saved tile view restores the old pan, so Reset has no lasting effect on the tile's camera.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialCamera.tsx
- size: design
- cause: saved tile view survives a trial restart
- confidence: sure

## An outgoing 3D instrument leaves its missing-camera mark on a replacement
- where: packages/labkit/src/trial/useOrbitView.tsx:76 (TrialOrbitProvider)
- scenario: A development trial with undeclared orbit reports a raw depth-tested renderer. Replace its instrument with a compatible 2D implementation while keeping the trial mounted. The title keeps the 3D warning because found belongs to the provider's lifetime and the new instrument also leaves orbit undeclared.
- evidence: read
- severity: low
- size: function
- cause: detected renderer state is carried across instrument replacement
- confidence: sure

## A canvas can spend its only depth report on a trial with no watcher
- where: packages/labkit/src/trial/watch3d.ts:79 (depthFound)
- scenario: A raw WebGPU canvas sets a depth-testing pipeline inside an orbit-equipped trial while another trial has installed the development watch. Finding the equipped trial marks the canvas as reported even though no watcher hears it. Move that same canvas into a trial with an undeclared orbit, continuing to set the depth pipeline each pass. The missing-camera warning never appears.
- evidence: read
- severity: low
- size: function
- cause: detection deduplicated globally by canvas before confirming delivery
- confidence: sure

## Returning to a storage while a replacement is loading can reopen stale marks
- where: packages/labkit/src/trial/useKeptMarks.ts:22 (useKeptMarks)
- scenario: Load marks from storage A, edit them, then switch the instrument to storage B. The loading boundary unmounts the runtime and flushes the edited marks to A. Switch back to A before B's load finishes. The hook still holds A's original load result and mounts it immediately, dropping the flushed edits from the live trial.
- evidence: read
- severity: medium
- size: function
- cause: cached load retained while another storage owns the trial
- confidence: sure

## A removed tool can remain selected after an instrument update
- where: packages/labkit/src/trial/useTrialTool.ts:28 (useTrialTool)
- scenario: Select an instrument's pen, then replace that instrument with a compatible version whose tools list has only Select. The stored pen id wins over the replacement's declared initial tool, leaving the chrome with no selected tool while the render context reports a tool the instrument no longer offers.
- evidence: read
- severity: medium
- size: function
- cause: stored tool id accepted without checking the current tool list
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
