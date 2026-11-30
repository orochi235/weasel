## A worker image load can hang forever when a later page in its snapshot is disposed before its turn
- where: packages/core/src/canvas/renderWorker/workerImages.ts:20 (loadFromPages), :52 (askPage)
- scenario: two hosts share a worker (`hostSceneRender` over two ports). An SVG or `bitmapSrc` load starts and snapshots `[...pages]` = [A, B]. While A's request is out, host B is disposed (its `dispose` splices it out and clears its `waiting`). A then rejects (it cannot serve the source, or it is disposed too), and the loop calls B's `askPage`: it adds a waiter to B's map, which nothing will answer or reject again (B's port listener is gone), and posts a request nobody routes back. The load's promise never settles, so the renderer holds that source as pending for good. It should skip, or immediately reject, a page that has been disposed.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/workerImages.ts
- size: function
- cause: snapshot of pages iterated without checking each is still live
- confidence: likely

## Animator calls riding a frame are dropped silently when the worker has no scene
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:166 (hostSceneRender, frame)
- scenario: the page calls `animator.play('k')` before the first frame. That frame carries the scene reset and the play op. If the reset fails to land (for example `loadScene` throws because the worker module's registry lacks a key the page's scene uses), `mirror.scene` is still `null`, and `failed = scene && msg.animations ? … : []` throws the ops away with no error reported. `frameSync` already took them out of its queue, so the resend after `drawn lost` carries the scene but not the play. The page holds a handle to an animation that never starts, and its cancel/pause calls do nothing. The ops should be reported as failed, or kept until a scene exists.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: line
- cause: null-scene branch discards ops instead of reporting or holding them
- confidence: likely

## The once-per-group warning set grows without bound
- where: packages/core/src/canvas/renderWorker/workerStack.ts:62 (groupsFor, warnedGroups)
- scenario: `warnedGroups` is module-level and keyed by consumer-supplied `LayerGroup.id`s. An app that mints group ids per document or per session (for example `group-${uuid}`) and names a worker-painted layer in each one adds an entry per id for the life of the page, and never removes any. Nothing caps it. Compare `onceEach` in startSceneRenderWorker.ts, which caps at `WARNED_CAP`.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/workerStack.ts
- size: line
- cause: unbounded module-level cache
- confidence: sure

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
