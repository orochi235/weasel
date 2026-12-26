## A later handle command changes what an intervening animation program observes
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:40 (programReads)
- scenario: Pause a running handle, queue a worker program that reads that run's paused flag from animator.live(), then resume the handle before the next frame. Folding removes the pause across the play, so the program observes a running animation. The program should see the pause in effect until the following resume.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/foldAnimationOp.ts
- size: function
- cause: program-read barrier excludes handle commands
- confidence: sure

## Cancel-all folding discards the order of cancellation callbacks
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:32 (supersedes)
- scenario: Start two tweens with onCancel callbacks that update the same scene property. Once both are running, cancel the second by handle and call cancelAll before the next frame. The handle cancel is removed, so both are canceled in the animator's iteration order. The second tween's callback should run before the first one's, as it does when the calls land in separate frames.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/foldAnimationOp.ts
- size: function
- cause: cancellation treated as an overwriteable state
- confidence: sure

## Ending a drag can make the committed node disappear from color sampling
- where: packages/core/src/canvas/renderWorker/useWorkerStack.ts:198 (useWorkerStack)
- scenario: Sample a node's original position immediately after canceling a drag, before the worker receives the frame that restores its alpha. The live page ghost list is already empty, but the last painted worker frame still holds alpha zero for the node. The sample misses the node that the color API promises to read at its committed position.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameWriter.ts, packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/paintedFrame.ts, packages/core/src/canvas/renderWorker/workerStack.ts
- size: design
- cause: current ghost list paired with last-frame alpha
- confidence: sure

## A resize followed by a failed paint leaves invisible nodes pickable
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:112 (readFrameIds)
- scenario: Paint an untiled scene, then resize its canvas on a frame whose custom drawOne throws. The backing store empties, and snapshot already returns null. readIds re-renders the cached pre-resize commands at the renderer's new dimensions and gives ids for geometry that is absent from the canvas.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/paintedFrame.ts
- size: line
- cause: id read ignores cleared backing store
- confidence: sure

## Color reads can return document pixels during context loss
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:130 (sampleFrame)
- scenario: Lose the worker canvas's WebGL context after a successful paint and call colorAt before the next frame. Id reads return null, but colorAt can produce a color from its separate offscreen renderer even though the display context is lost. It should report the absence of a readable painted frame.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/paintedFrame.ts
- size: line
- cause: color sampling omits the display context check
- confidence: sure

## Two plays that return the same running handle leak earlier page ids
- where: packages/core/src/canvas/renderWorker/workerAnimations.ts:82 (createWorkerAnimations)
- scenario: Register a program that reuses a running tween and returns its handle whenever play is called again. Invoke play repeatedly, then let the tween finish. Only the last page id is removed. Earlier page handles remain in the map indefinitely and retain the tween, even though the run has ended.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerAnimations.ts
- size: function
- cause: reverse map stores one page id per animator id
- confidence: sure

## Stack snapshots can splice together different frames
- where: packages/core/src/canvas/renderWorker/workerStack.ts:200 (snapshotStack)
- scenario: Take a snapshot of a stack during a pan. The worker begins its bitmap capture when its request arrives, but the page runs are saved as live canvas references and read only after all worker captures resolve. A page frame during that wait can put a grid or overlay at a newer view than the scene in the same snapshot.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerStack.ts
- size: design
- cause: page canvases sampled after the asynchronous capture
- confidence: sure

## Color sampling changes the worker's image filter
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (hostSceneRender)
- scenario: Set imageMinification to linear in serveSceneRender and shrink a high-contrast bitmap. The display renderer uses the supplied filter, while colorAt re-rasterizes through a sampler that hardcodes mipmap. A pixel near a fine stripe can sample a different color from the document the worker drew.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts, packages/core/src/canvas/renderSceneToPixels.ts, packages/core/src/canvas/renderSceneToPixelsTypes.ts
- size: design
- cause: display rasterization settings dropped on sampler creation
- confidence: sure

## Startup can stay pending after a lost ready message
- where: packages/core/src/canvas/renderWorker/workerHealth.ts:108 (watchWorkerHealth)
- scenario: In the worker harness, garble the startup reply and then answer the timeout ping with its pong. The pong drains the ping timer while only ready can leave starting. Frames can land normally, but status stays starting indefinitely and the startup deadline never runs again.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/workerHealth.ts
- size: function
- cause: ping recovery does not settle initialization
- confidence: likely

## Files read

packages/core/src/canvas/renderWorker/WorkerCanvasStack.tsx
packages/core/src/canvas/renderWorker/WorkerSceneView.tsx
packages/core/src/canvas/renderWorker/cloneable.ts
packages/core/src/canvas/renderWorker/foldAnimationOp.ts
packages/core/src/canvas/renderWorker/frameSync.ts
packages/core/src/canvas/renderWorker/frameWriter.ts
packages/core/src/canvas/renderWorker/layerRuns.ts
packages/core/src/canvas/renderWorker/liveClients.ts
packages/core/src/canvas/renderWorker/paintedFrame.ts
packages/core/src/canvas/renderWorker/protocol.ts
packages/core/src/canvas/renderWorker/requests.ts
packages/core/src/canvas/renderWorker/sampleScene.ts
packages/core/src/canvas/renderWorker/sceneDiff.ts
packages/core/src/canvas/renderWorker/sceneMirror.ts
packages/core/src/canvas/renderWorker/serveSceneRender.ts
packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts
packages/core/src/canvas/renderWorker/statusRelay.ts
packages/core/src/canvas/renderWorker/testing/customDraw.worker.ts
packages/core/src/canvas/renderWorker/testing/fakeWorker.ts
packages/core/src/canvas/renderWorker/testing/sceneRender.worker.ts
packages/core/src/canvas/renderWorker/useWorkerStack.ts
packages/core/src/canvas/renderWorker/workerAnimations.ts
packages/core/src/canvas/renderWorker/workerAnimator.ts
packages/core/src/canvas/renderWorker/workerHealth.ts
packages/core/src/canvas/renderWorker/workerImages.ts
packages/core/src/canvas/renderWorker/workerReads.ts
packages/core/src/canvas/renderWorker/workerStack.ts
<!-- done: 9 findings, files read: 27 -->
