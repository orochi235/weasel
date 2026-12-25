## Shared config writes skip the instrument's config-change callback
- where: packages/labkit/src/trial/useConfigWrites.ts:135 (useConfigWrites)
- scenario: An instrument declares onConfigChange to recompute state when a setting changes and binds that setting to lab over. Editing that setting takes the early applyOver branch, which calls mounted handlers but never onConfigChange. The setting changes while the derived state remains stale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separate callback paths for local and shared config
- confidence: sure

## Shared config drafts can split into separate undo steps on a mounted history
- where: packages/labkit/src/trial/useConfigWrites.ts:102 (useOverWrite)
- scenario: An instrument mounts a batching history with undo stamps. Draft a shared slider from 10 to 11, then to 12. The first draft captures its gesture version inside the batch. Closing the batch changes the top stamp, so the next draft gets a new coalescing key. Undo returns to 11 instead of 10. Local config writes refresh the version after the batch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture version captured before batch commit
- confidence: likely

## A shared config setter that keeps the old value leaves a false pending value
- where: packages/labkit/src/trial/useOverWrites.ts:47 (useOverWrites)
- scenario: An app supplies Lab over with a setter that clamps a preference to its supported range. The committed value is already the maximum, 100, and the instrument requests 110. The app keeps 100. The hook continues reading 110 because the committed value never differs from its pending base. Its change handlers see 110 and a later undo entry can use 110 as the old value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: design
- cause: void setter provides no acknowledgement of the accepted value
- confidence: sure

## A WebGPU pass with generator-provided attachments escapes camera detection
- where: packages/labkit/src/trial/watch3d.ts:224 (installGpuDepthWatch)
- scenario: A raw WebGPU trial uses a generator to yield its canvas color attachment, passes it to beginRenderPass with a depth attachment, and draws with a depth-testing pipeline. The browser consumes the iterable during beginRenderPass. The watcher iterates the exhausted generator afterward, associates no canvas with the pass, and misses the missing-camera warning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: second traversal of a single-use iterable
- confidence: sure

## A depth-tested canvas can move to a second trial without triggering its warning
- where: packages/labkit/src/trial/watch3d.ts:73 (depthFound)
- scenario: An instrument reuses a WebGL canvas when moving its view from one trial to another. Depth testing was first detected in the old trial. Even if the renderer enables depth testing again after attaching to the new trial, the watcher skips the canvas forever. The new trial can draw without an orbit and receive no warning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deduplication by canvas instead of canvas and owning trial
- confidence: sure

## Reattaching a saved trial history to an independent lab can leave it empty
- where: packages/labkit/src/trial/useRestoredHistory.ts:58 (useRestoredHistory)
- scenario: Mount two independent labs using the same in-memory saved data object, so their records reference the same saved trial history object. The first effect adds that object to the module-wide WeakSet. The second trial skips restoration even though its record has no live history. Each lab should restore its own stack.
- evidence: read
- severity: low
- fix:
- size: function
- cause: restoration deduplicated globally by payload identity
- confidence: likely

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

<!-- done: 6 findings, files read: 32 -->
