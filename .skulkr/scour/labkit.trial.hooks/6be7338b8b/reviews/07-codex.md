## A shared setting drag can split into multiple undo steps
- where: packages/labkit/src/trial/useConfigWrites.ts:91 (useOverWrite)
- scenario: An instrument mounts a batching history and a slider writes a shared preference with draftConfig. The draft records inside the batch and captures the old history version. Closing the batch publishes the undo step. The next draft sees a different version and records a second step, so one drag takes multiple undos.
- evidence: read
- severity: medium
- size: function
- cause: shared writes omit the post-batch gesture version refresh
- confidence: sure

## Shared setting writes skip the instrument's config-change callback
- where: packages/labkit/src/trial/useConfigWrites.ts:138 (useConfigWrites)
- scenario: An instrument draws a slider over a shared preference and uses onConfigChange to update its derived state. Moving the slider updates the shared value and notifies useTrialConfigChange handlers, but never calls onConfigChange. A trial-owned slider does call it through the same setConfig API.
- evidence: read
- severity: medium
- size: function
- cause: shared write returns before the instrument callback
- confidence: sure

## A replacement instrument inherits the previous instrument's missing-camera warning
- where: packages/labkit/src/trial/useOrbitView.tsx:96 (TrialOrbitProvider)
- scenario: Replace an undeclared-orbit instrument whose raw WebGL renderer was detected with an undeclared-orbit replacement that draws only 2D and has the same render hook shape. The trial stays mounted and the title bar still marks it as missing a camera, because found applies to the provider rather than the instrument that drew the renderer.
- evidence: read
- severity: low
- size: function
- cause: renderer detection state outlives its instrument
- confidence: sure

## A canceled draft permanently removes preexisting undo or redo entries
- where: packages/labkit/src/trial/useWriteGestures.ts:101 (takeBackIfUnchanged)
- scenario: Undo an edit, then drag a state handle and cancel it by settling on its original state, as RenderContext.draftState documents. The first draft records an entry and clears the old redo branch. Settlement undoes and drops the draft entry, leaving the old edit impossible to redo. With a full bounded undo stack the transient entry also evicts the oldest undo step, even though the drag produced no change.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useStateWrites.ts, packages/labkit/src/trial/useConfigWrites.ts, packages/labkit/src/trial/useTrialSnapshot.ts
- size: design
- cause: committed history entry used for a provisional edit
- confidence: sure

## Shared setting reads can retain a superseded write after the values commit
- where: packages/labkit/src/trial/useOverWrites.ts:44 (useOverWrites)
- scenario: Within a batched event, a trial drafts a shared size from 10 to 20, then the app's preference setter restores 10 before React commits. The panel and ctx.over.read see 10. The trial's write hook keeps answering 20 because the committed value still equals its original base. Trying to draft 20 again is suppressed as unchanged, and undo can capture 20 as a redo value even though the app holds 10.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: design
- cause: pending write acknowledgement inferred from value inequality
- confidence: sure

## WebGPU camera detection loses render-pass attachments supplied by an iterator
- where: packages/labkit/src/trial/watch3d.ts:230 (installGpuDepthWatch)
- scenario: A raw WebGPU instrument yields a canvas texture attachment from a generator used as GPURenderPassDescriptor.colorAttachments. WebGPU consumes the iterable when beginRenderPass runs. The development wrapper iterates it again afterward, finds no canvas, and misses the depth-tested view.
- evidence: read
- severity: low
- size: function
- cause: render-pass color attachments read after the native call consumed them
- confidence: sure

## Settling an interrupted config draft also closes the new gesture
- where: packages/labkit/src/trial/writeGesture.ts:36 (settledGesture)
- scenario: Draft a slider, then make a mark edit while it is open. SetConfig on the slider now starts a separate step because the history version changed. SettledGesture clears that new gesture based on the old draft still having the same path. A further SetConfig to the same path within 500 ms starts yet another undo step, although the two uninterrupted ordinary writes should group.
- evidence: read
- severity: low
- size: line
- cause: settlement compares paths without checking gesture identity
- confidence: sure

## The zoom controls and an orbit instrument disagree after its distance limit changes
- where: packages/labkit/src/trial/useTrialChromeContext.ts:147 (useTrialChromeContext)
- scenario: Keep an orbit view at distance 20 while replacing its instrument definition with one whose maximum distance is 10 and whose home is 5. UseTrialCamera clamps the camera it draws and reports 50% magnification. The chrome passes the retained raw distance 20 to orbitZoomView.zoomOf, which deliberately reads it without distance limits and displays 25%. The readouts agree only after a view write replaces the retained distance.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialCamera.tsx, packages/labkit/src/canvas/orbitZoom.ts
- size: function
- cause: zoom reads the stored distance while rendering uses the clamped distance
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
