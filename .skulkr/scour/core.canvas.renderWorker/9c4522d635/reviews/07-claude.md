## A frame that fails to clone is never followed by another: the canvas sits stale until an unrelated change
- where: packages/core/src/canvas/renderWorker/frameSync.ts:44 (send)
- scenario: `post` throws DataCloneError, for example on an override `data` result or an `extraCommands` entry that briefly holds something uncloneable. `frames.lost()` resets the writer and the animator ops are queued again, but no `due()` fires. Nothing schedules the frame that "carries everything" (the comment's words), so the worker keeps the old scene, view and size until something unrelated asks for a frame. The ack-timeout path (`landed(false)`) does call `due()`, so the two loss paths disagree.
- evidence: read
- severity: low
- size: line
- cause: missing `due()` on the clone-failure path
- confidence: likely

## Animator calls carried by a frame are silently dropped while the worker has no scene
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:178 (hostSceneRender frame)
- scenario: a reset fails to land (`mirror.apply` throws inside `loadScene`), so `mirror.scene` is null. The next frame carries `animations: [{op:'play',…}]`. `failed = scene && msg.animations ? … : []` drops every op with no error reported. The frame goes back as `drawn lost`, which makes the page resend the scene but not the ops, so `animator.play(...)` from the page never runs and nothing says so. The page-side clone-failure path does queue ops again (frameSync.ts:48), so a lost frame keeps its ops on one path and loses them on the other.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: function
- cause: ops gated on scene presence with no report or requeue
- confidence: likely

## `snapshotStack` composes a partial image when a worker canvas gives no answer, where `readStackIds` answers null
- where: packages/core/src/canvas/renderWorker/workerStack.ts:146 (snapshotStack)
- scenario: one worker run's client has failed, or its snapshot timed out, so `s.client?.snapshot()` resolves `null`. The loop skips it and returns a bitmap with that run's layers missing. The handle's `snapshot()` then returns what looks like a valid picture of the canvas with the scene absent. `readStackIds` (same file, line 126) treats the same case as "no answer" and returns null. One question, two answers.
- evidence: read
- severity: low
- size: line
- cause: null worker snapshot treated as empty layer
- confidence: sure

## The layer-group warning is remembered realm-wide by group id, without bound
- where: packages/core/src/canvas/renderWorker/workerStack.ts:66 (groupsFor)
- scenario: `warnedGroups` is a module-level Set keyed only by `g.id`. A second canvas, or a later document, whose group shares an id like `"fx"` never warns, even though its group names a worker-painted layer. The set also grows with every distinct group id seen for the life of the page.
- evidence: read
- severity: low
- size: line
- cause: module-global dedupe set
- confidence: sure

## A start that throws after the canvas transfer leaves the canvas un-spent, so every later hold throws instead of answering null
- where: packages/core/src/canvas/renderWorker/liveClients.ts:31 (holdRenderWorker)
- scenario: `startSceneRenderWorker` throws after `transferControlToOffscreen` succeeded. The `post` of `init` can throw, and so can `watch()` (for example `scene.subscribe` throwing on a bad scene input). Its own doc says the canvas "cannot be handed over again". But `holdRenderWorker` adds the canvas to `SPENT` only on release, not here. The next hold on that element (a StrictMode re-run, or a layout effect re-running) calls `transferControlToOffscreen` again and throws `InvalidStateError`. It should return `null`, so that `WorkerSceneView` and `useWorkerStack` remount a fresh canvas.
- evidence: read
- severity: low
- size: function
- cause: SPENT not recorded on a failed start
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

<!-- done: 5 findings, files read: 21 -->
