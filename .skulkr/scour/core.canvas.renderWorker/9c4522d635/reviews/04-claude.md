## Animator calls queue without bound while the page's frame loop is stopped, then all run in one frame
- where: packages/core/src/canvas/renderWorker/frameSync.ts:63 (queue)
- scenario: a page plays a worker animation on each data update (`workerRef.current.animator.play('pulse', …)` once a second) while its tab is hidden or the canvas is off screen. `useFrameLoop` stops, so `sync` never runs and `ops` only grows: an hour hidden holds about 3600 `play` ops, and on return the first frame sends and starts every one of them at once. Ops for a frame nobody saw should be bounded, for example by collapsing them or dropping plays whose run would already have ended. As it stands the array is unbounded for as long as the page stays hidden.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts
- size: function
- cause: op queue with no bound while hidden
- confidence: likely

## A load that falls through to a disposed host's page waits forever
- where: packages/core/src/canvas/renderWorker/workerImages.ts:20 (loadFromPages)
- scenario: two hosts share one worker realm (`hostSceneRender` on two ports). An SVG or `bitmapSrc` load starts, and `loadFromPages` copies `[...pages]` = [A, B]. A answers with an error, and B is disposed before the loop reaches it. The loop still calls B's `askPage`, which registers a waiter in B's already-cleared `waiting` map and posts on B's port, whose listener is gone. Nothing ever settles that promise, so the image stays pending for good and nothing asks the remaining pages. Expected: an `askPage` of a disposed host rejects at once, so the loop moves on, or the loop skips pages that are no longer in `pages`.
- evidence: read
- severity: low
- size: line
- cause: iterating a snapshot that includes disposed pages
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

<!-- done: 2 findings, files read: 21 -->
