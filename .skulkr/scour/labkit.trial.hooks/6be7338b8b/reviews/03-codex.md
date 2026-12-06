## Layer list displays a different stacking order from the canvas
- where: packages/labkit/src/trial/useTrialLayers.ts:74 (useTrialLayers)
- scenario: Declare an always-on foreground grid after a movable content layer in canvas draw order. The grid draws over the content, while the list pins it below the content regardless of canvas order. The displayed stack should agree with the draw stack.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pinning applied only to list order
- confidence: sure

## Pending marks can be saved into newly selected annotation storage
- where: packages/labkit/src/trial/useTrialMarks.ts:183 (useSavedMarks)
- scenario: Swap a mounted trial from custom mark storage to record storage before a pending mark save fires. The mark store stays mounted when record.annotations is unchanged, and the outgoing effect flushes the old store through the latest save callback, which writes those marks into the trial record. The pending save belongs to the storage that owned the edit.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: outgoing save follows latest destination
- confidence: sure

## A changed final slider value leaves the settled edit eligible for coalescing
- where: packages/labkit/src/trial/useTrialWrites.ts:193 (useTrialWrites)
- scenario: Draft a slider value, settle it at a slightly different value, then start a second drag of the same slider within 500 ms. Recording the changed final value already overwrote open with false, so settledGesture cannot clear the gesture and Undo rolls back both drags together. Settling at the last drafted value does clear it because apply returns early.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useWriteGestures.ts, packages/labkit/src/trial/writeGesture.ts
- size: function
- cause: draft flag overwritten before settlement
- confidence: sure

## Shared settings can drop a write back to the previous value in the same turn
- where: packages/labkit/src/trial/useTrialWrites.ts:130 (useTrialWrites)
- scenario: With the lab keeping shared preference x at 1, an instrument synchronously calls setConfig on x with 2 and then 1. The first write queues React state and the second compares against the still-committed value 1 and returns early. The lab commits 2 when the last requested value was 1.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: design
- cause: no-op check reads committed context instead of pending writes
- confidence: sure

## Returning a config gesture to its starting value can undo a different entry
- where: packages/labkit/src/trial/useWriteGestures.ts:92 (takeBackIfUnchanged)
- scenario: A draft changes a value and a later draft returns it to the starting value. A config-change handler emits a snapshot event as the second draft runs, adding an entry above the gesture without changing the fields readTrialEdit compares. The take-back undoes and drops the handler entry while leaving the gesture entry in the stack. It should remove only the entry created by that gesture.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialWrites.ts, packages/labkit/src/trial/writeGesture.ts
- size: function
- cause: take-back assumes the top entry still belongs to the gesture
- confidence: sure

## Resizing an orbit viewport can erase a user-set field of view
- where: packages/labkit/src/trial/useViewPlacement.ts:30 (sitsAt)
- scenario: An orbit with a size-dependent initialView opens, then an instrument control calls setCamera with a different fov and otherwise identical camera fields. Resizing the tile reapplies the initial camera and deletes the fov change because sitsAt ignores it. Orbit projection changes should count as changes to the view.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: partial camera equality
- confidence: sure

## A running job can keep folding items after its capability is removed
- where: packages/labkit/src/trial/useTrialJob.ts:26 (useTrialJob)
- scenario: Replace a mounted instrument's running auto job with no job while its generator is awaiting input. With no job key before or after, useJob sees no key or epoch change and leaves the generator alive. Later items are consumed through the fallback no-op, and a long-lived generator keeps its resources after the job disappears from chrome. Removing the capability should cancel the run.
- evidence: read
- severity: medium
- fix: packages/labkit/src/job/useJob.ts
- size: function
- cause: capability removal substitutes a no-op without invalidating the run
- confidence: sure

## Reconfiguring a WebGPU canvas leaves it registered with its former device
- where: packages/labkit/src/trial/watch3d.ts:148 (installGpuDepthWatch)
- scenario: Configure a trial canvas with device A before any depth pipeline exists, then reconfigure it with device B for 2D rendering. If A later creates a depth pipeline for another canvas, the original trial gets the missing-orbit warning too. It should be associated with B only.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: device registration never removes prior canvas association
- confidence: sure

## Re-enabling the same custom mark storage can load an obsolete document
- where: packages/labkit/src/trial/useKeptMarks.ts:22 (useKeptMarks)
- scenario: Load custom storage A, add a mark and let it save, switch the still-mounted Trial to record storage, then switch it back to A. The hook kept the original loaded object over the interval with no custom storage, so it skips load and returns the document from before the edit. Returning to A should read the current saved marks.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: loaded document survives a storage identity transition
- confidence: sure

## The missing-orbit indicator stays on after a conditional 3D view disappears
- where: packages/labkit/src/trial/useOrbitView.tsx:70 (TrialOrbitProvider)
- scenario: An undeclared instrument mounts a child that calls useOrbitView only in its 3D display mode. Switching back to 2D unmounts the child, but the title bar retains the missing-camera indicator indefinitely. The context promises null while the trial draws no 3D view.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/watch3d.ts
- size: design
- cause: detection is latched without a view teardown signal
- confidence: sure

## Hiding all sidebar sections leaves a button that opens an empty dialog
- where: packages/labkit/src/trial/useTrialContributions.ts:52 (useTrialContributions)
- scenario: Float a trial's sidebar and hide its sole sidebar contribution through the lab's hide option. The toggle survives because its eligibility was checked before hide, and clicking it opens an empty settings dialog. Without a displayed sidebar section there is no dialog content to open.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: toggle eligibility uses pre-hide contributions
- confidence: sure

## Files read

packages/labkit/src/trial/useKeptMarks.ts
packages/labkit/src/trial/useOrbitView.tsx
packages/labkit/src/trial/useRestoredHistory.ts
packages/labkit/src/trial/useRuntimeSections.tsx
packages/labkit/src/trial/useTrialBody.tsx
packages/labkit/src/trial/useTrialCamera.tsx
packages/labkit/src/trial/useTrialChromeContext.ts
packages/labkit/src/trial/useTrialClock.ts
packages/labkit/src/trial/useTrialConfig.ts
packages/labkit/src/trial/useTrialContributions.ts
packages/labkit/src/trial/useTrialDragDrop.tsx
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

<!-- done: 11 findings, files read: 27 -->
