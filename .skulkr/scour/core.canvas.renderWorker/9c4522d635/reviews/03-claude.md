## One uncloneable value in a frame blanks the worker canvas for good, and the failed send schedules no retry
- where: packages/core/src/canvas/renderWorker/frameSync.ts:43 (createFrameSync send)
- scenario: a node's `data` holds a function or other uncloneable value (or an `extraCommands` entry does). `post` throws DataCloneError; the catch calls `frames.lost()`, so the next frame resends the whole scene (reset) and every input, including the same uncloneable value, which throws again. Every later frame fails the same way: no scene change, view or size ever reaches the worker, the canvas freezes on its last paint (or stays blank), and the warning fires once. Each change also re-serializes the whole scene (`diff.forget` → `whole`). The catch also neither calls `due()` nor marks a frame owed, so the requeued animator ops wait for some unrelated change. `workerAnimator.play` guards its `params` against exactly this ("queued, it would fail every frame it rode on, and the worker would stop painting"), but scene data and `extraCommands` get no such guard.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/frameWriter.ts
- size: design
- cause: a clone failure retried as a full resend with no way to isolate or drop the offending field
- confidence: likely

## A stack snapshot leaves out a worker's layers silently when that worker gives no answer
- where: packages/core/src/canvas/renderWorker/workerStack.ts:146 (snapshotStack)
- scenario: a `<Canvas worker>` stack where one worker run's `snapshot()` resolves `null` (timed out, failed, or not painted yet). `snapshotStack` composes the remaining canvases and returns an ImageBitmap with that run's pixels missing. `WorkerCanvasHandle.snapshot` says it answers `null` when "the worker gave no answer", and `readStackIds` returns `null` in the same case, since a partial answer cannot be told from a real one. So the two cross-stack reads answer the same question two different ways, and a caller gets an image that looks valid but is missing the scene.
- evidence: read
- severity: medium
- size: line
- cause: null worker snapshot treated as an empty layer instead of no answer
- confidence: sure

## Animator calls on a frame whose scene has not landed are dropped without an error
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:166 (hostSceneRender frame)
- scenario: the first frame's `reset` fails in the worker (say a registry key the worker module didn't register, so `loadScene` throws), so `mirror.scene` stays `null`. The same frame carries `animations: [{ op: 'play', … }]`. `scene && msg.animations ? animations.run(...) : []` skips them and reports nothing for them. The page already spliced them out of its queue (`ops.splice(0)`), and a `drawn … lost` only resends scene inputs, not ops. The `play` is lost for good, with no warning about it, even after a later reset succeeds.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/frameSync.ts
- size: function
- cause: ops gated on the scene existing, with nothing requeued or reported
- confidence: sure

## A start that throws after the canvas transferred leaves the canvas unmarked, so every later hold throws instead of answering null
- where: packages/core/src/canvas/renderWorker/liveClients.ts:31 (holdRenderWorker)
- scenario: `startSceneRenderWorker` runs `transferControlToOffscreen()` and then throws (the init `post` or `watch()` throws). `holdRenderWorker` rethrows without adding the canvas to `SPENT`. On the next hold of that element (effect re-run, StrictMode setup, a retry after an error boundary), it calls `transferControlToOffscreen` again, which throws InvalidStateError, rather than returning `null` so the owner mounts a new canvas (`remount` / `setGeneration`). `startSceneRenderWorker`'s own doc says a canvas whose transfer went through "cannot be handed over again", but nothing records it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts
- size: function
- cause: spent-ness recorded only on release, not on a failed start after the transfer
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

<!-- done: 4 findings, files read: 21 -->
