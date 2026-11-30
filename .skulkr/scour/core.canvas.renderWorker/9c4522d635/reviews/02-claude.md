# Findings: core.canvas.renderWorker

## Animator calls queue without bound while the frame loop is stopped, then all replay in one frame
- where: packages/core/src/canvas/renderWorker/frameSync.ts:63 (createFrameSync `queue`)
- scenario: a page calls `workerRef.animator.play(...)` (or `setTimeScale`, `pause`, …) on each data update while the canvas is off screen or the tab is hidden. `useFrameLoop` paints nothing then, so `sync` never runs, and `ops` grows by one entry per call with no cap. When the canvas becomes visible again, the first frame carries every queued op, and every `play` queued while hidden starts at once. It should either cap or fold the queue (for example, drop ops for runs cancelled before sending, keep only the last scale), or say that it is unbounded.
- evidence: read (`queue: (op) => { ops.push(op); }`; ops leave only through `ops.splice(0)` inside `sync`, which the visible-only frame loop calls)
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts
- size: function
- cause: unbounded queue drained only by a frame loop that pauses
- confidence: likely

## Animation ops on a frame whose scene failed to load are dropped without any error
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:177 (hostSceneRender `frame`)
- scenario: the first frame's `reset` throws in `mirror.apply` (for example, a node function key the worker's `scene.registry` lacks, so `loadScene` throws before `scene` is set), and the same frame carries an `animator.play`. `failed = scene && msg.animations ? … : []` skips the ops while `mirror.scene` is null and reports nothing for them. The page counts the frame as lost and resends the scene, but it does not requeue the ops, so the play never happens and nothing explains why. The worker should either report the skipped ops as failed or tell the page to resend them.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/core/src/canvas/renderWorker/frameSync.ts
- size: function
- cause: ops silently skipped when the scene is null
- confidence: likely

## A start that throws after the canvas transfer leaves the canvas unmarked, so every later hold throws instead of answering `null`
- where: packages/core/src/canvas/renderWorker/liveClients.ts:31 (holdRenderWorker)
- scenario: `startSceneRenderWorker` throws after `transferControlToOffscreen` succeeded (its own docs allow this: "A canvas whose transfer went through before the throw cannot be handed over again"). `holdRenderWorker` rethrows but never adds the canvas to `SPENT`. The next hold on the same element (a retry after an error boundary, or the StrictMode re-run) calls `transferControlToOffscreen` again and throws `InvalidStateError`, when it should get `null` and let the owner mount a new canvas.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/liveClients.ts
- size: line
- cause: spent canvas not recorded on a failed start
- confidence: likely

## Files read
packages/core/src/canvas/renderWorker/WorkerCanvasStack.tsx
packages/core/src/canvas/renderWorker/WorkerSceneView.tsx
packages/core/src/canvas/renderWorker/frameSync.ts
packages/core/src/canvas/renderWorker/frameWriter.ts
packages/core/src/canvas/renderWorker/layerRuns.ts
packages/core/src/canvas/renderWorker/liveClients.ts
packages/core/src/canvas/renderWorker/protocol.ts
packages/core/src/canvas/renderWorker/requests.ts
packages/core/src/canvas/renderWorker/sceneDiff.ts
packages/core/src/canvas/renderWorker/sceneMirror.ts
packages/core/src/canvas/renderWorker/serveSceneRender.ts
packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts
packages/core/src/canvas/renderWorker/statusRelay.ts
packages/core/src/canvas/renderWorker/testing/fakeWorker.ts
packages/core/src/canvas/renderWorker/testing/sceneRender.worker.ts
packages/core/src/canvas/renderWorker/useWorkerStack.ts
packages/core/src/canvas/renderWorker/workerAnimations.ts
packages/core/src/canvas/renderWorker/workerAnimator.ts
packages/core/src/canvas/renderWorker/workerHealth.ts
packages/core/src/canvas/renderWorker/workerImages.ts
packages/core/src/canvas/renderWorker/workerStack.ts

<!-- done: 3 findings, files read: 21 -->
