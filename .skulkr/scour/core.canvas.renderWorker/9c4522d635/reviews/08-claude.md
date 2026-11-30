# Findings: core.canvas.renderWorker

## A frame whose `write` throws partway loses the scene changes it had already taken from the diff
- where: packages/core/src/canvas/renderWorker/frameWriter.ts:82 (createFrameWriter → write)
- scenario: The scene changes (content version moves), so `write` calls `diff.next(scene)` and sets `sceneVersion = version`. The diff now counts those nodes as sent. Then a consumer function `write` calls throws on this frame: an override's `data` function inside `wireOverrides` (line 94), or `inputs.alphaFor` inside `alphaChanges` (line 100, which has also already updated `alphas` for the nodes before the throwing one). `frameSync.sync` calls `write()` outside its try (frameSync.ts:57), so the throw escapes, nothing is posted, and `frames.lost()` is never called. On the next frame `version === sceneVersion`, so no delta is written. The worker never receives those node changes or the half-recorded alphas, and keeps painting the old nodes until some later edit happens to touch the same ids. It should instead resend everything next frame, the way a frame that fails to clone does (frameSync.ts:44).
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts
- size: line
- cause: diff state committed before the message is complete; no rollback on throw
- confidence: likely

## A late `drawn { lost }` for a frame that already timed out forces one more whole-scene resend
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:203 (worker message listener)
- scenario: A busy worker takes longer than `timeout` to answer frame N, and N's inputs failed to land. The ack times out, so `landed(false)` already calls `frames.lost()`, and frame N+1 goes out as a full reset. Then N's late answer arrives with `lost: true`, and the listener calls `frames.lost()` before `settle` drops the id as stale. So N+2 is a second full reset, even though N+1 already carried everything after N in the worker's order. `frames.lost()` should only run for the id that is still waiting.
- evidence: read
- severity: low
- size: line
- cause: lost flag acted on before checking that the id is still waiting
- confidence: likely

## Animator calls that ride on a frame while the worker has no scene copy are dropped without a word
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (hostSceneRender → frame)
- scenario: The frame's reset fails to apply (for example, a registry key the worker module does not register makes `loadScene` throw), so `mirror.scene` is still `null`. The page sent `animator.play('x')` with that frame. `failed = scene && msg.animations ? … : []` discards the ops: no error is reported for them, and they are not re-queued. When the page's next reset lands, the animation never plays. The input failure itself is reported, but the play disappears.
- evidence: read
- severity: low
- size: line
- cause: ops are skipped, not reported or deferred, when there is no scene
- confidence: sure

## A worker stack with no worker run reports `starting` forever
- where: packages/core/src/canvas/renderWorker/workerHealth.ts:47 (combinedStatus)
- fix: packages/core/src/canvas/renderWorker/useWorkerStack.ts
- scenario: `<Canvas worker>` whose `order` leaves out the scene layer, or whose layers include none that `paints` claims: `layerRuns` gives only page runs, `holdRuns` holds no client, and `relay.status()` is `combinedStatus([])`, which is `STARTING`. `handle.status` then says `starting` for as long as the canvas lives, with no change event to follow. A page that waits for `running` before reading ids or snapshotting waits forever, even though every canvas of the stack is painting. "No workers" should report running or disposed, not starting, once the stack has settled.
- evidence: read
- severity: low
- size: function
- cause: empty client list conflated with "not yet started"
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
