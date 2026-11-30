# Findings: core.canvas.renderWorker

## Animator calls that ride a frame with no scene copy are silently dropped
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:174 (hostSceneRender `frame`)
- scenario: the first frame's `scene.reset` fails to land in the worker (e.g. `loadScene` throws on a registry key the worker module lacks), so `mirror.scene` stays `null`. The page's `animator.play('x')` queued for that frame rides it; `scene && msg.animations ? … : []` skips the ops without running or reporting them. The page counts the frame lost and resends the scene, but not the ops, which were taken off its queue in `frameSync.sync`. The play never happens and nothing warns. It should either run the ops once a scene lands or report them as failed.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: line
- cause: ops discarded when the mirror is empty
- confidence: sure

## With no worker run, a stack's status reads `starting` forever
- where: packages/core/src/canvas/renderWorker/workerHealth.ts:51 (combinedStatus), used by packages/core/src/canvas/renderWorker/useWorkerStack.ts:132
- scenario: a `<Canvas>` in worker mode whose `paints` matches no layer currently in the stack (e.g. `layerOrder` leaves the scene layers out) holds no client, so `relay.status()` is `combinedStatus([])`, which returns STARTING. `WorkerCanvasHandle.status` then says `starting` for as long as that lasts, and a page waiting for `running` waits forever, although nothing is starting. The "none yet" answer is right only for the moment before the first hold.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/useWorkerStack.ts
- size: function
- cause: empty client list conflated with not-yet-started
- confidence: likely

## A worker image load can hang when one of several hosts sharing the worker is disposed mid-load
- where: packages/core/src/canvas/renderWorker/workerImages.ts:20 (loadFromPages)
- scenario: two hosts share one worker over MessagePorts (`hostSceneRender`), A and B. An SVG or `bitmapSrc` load starts and iterates `[...pages]` = [A, B]. While A's request is pending, B is disposed: it leaves `pages` and rejects only what was then waiting on it. A then answers with an error, and the loop moves on to B's `askPage` from the stale copy. That call adds a waiter to B's map, which nothing will drain again, and posts on B's port, which no one is listening to any more. The promise never settles, so the realm's image cache keeps that source pending, and host A never gets it. A disposed page should be skipped, or its `askPage` should reject at once.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/workerImages.ts
- size: function
- cause: snapshot of pages outlives dispose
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
