# Findings: core.canvas.renderWorker

## A frame whose write throws after the scene diff loses that diff for good
- where: packages/core/src/canvas/renderWorker/frameWriter.ts:84 (createFrameWriter.write)
- scenario: a scene edit bumps the content version; on the next frame `write` calls `diff.next(scene)` (which records the nodes as sent and advances its token) and sets `sceneVersion = version`, then calls consumer code that throws: an override's `data` function inside `wireOverrides` (line 94), or `inputs.alphaFor` inside `alphaChanges` (line 100). The message is never built or posted, and `frameSync.sync` (frameSync.ts:57) propagates the throw without calling `frames.lost()`. On the next frame the version matches `sceneVersion`, so the diff is never asked again: the worker's copy never gets those node changes (nor the overrides, since `overridesDirty` was cleared at line 93 before `wireOverrides` ran, nor the alphas already written into `alphas`) until some later reset. Expected: a write that fails leaves the writer as if nothing were written, or marks everything for resend.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameWriter.ts, packages/core/src/canvas/renderWorker/frameSync.ts
- size: function
- cause: sent-state committed before the message is complete
- confidence: sure

## `<SceneCanvas worker>` drops the scene slot's `lod` options
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:209 (hostSceneRender.paint)
- scenario: a `<SceneCanvas worker>` whose scene slot sets `lod: { collapseBelowPx: 24 }`. On the page, `buildSceneLayer` (buildSceneLayer.ts:239) hands `cfg.lod` to `createLodWalk`, so small subtrees collapse. On the worker path `workerInputs` (SceneCanvas/useSceneWorkerSurface.ts:25) forwards only `cull` from the slot, the protocol has no field for it, and `paint` calls `buildSceneViewCommands` with no `lod` argument, so the worker walks every node at full detail. The same slot paints differently with and without `worker`, and nothing warns. (docs/TODO.md:557 files the missing `LodState` hysteresis for the worker view, not the dropped options.)
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/frameWriter.ts, packages/core/src/canvas/SceneCanvas/useSceneWorkerSurface.ts, packages/core/src/canvas/renderWorker/workerStack.ts
- size: design
- cause: slot option not carried across the worker boundary
- confidence: likely

## Animator calls pile up without bound while no frame goes out
- where: packages/core/src/canvas/renderWorker/frameSync.ts:64 (createFrameSync.queue)
- scenario: a page calls `workerRef.current.animator.play(...)` (or `pause`/`setTimeScale`) on each data update while the canvas is scrolled off screen or the tab is hidden. `useFrameLoop` does not run, so `sync` never splices `ops`. Each call pushes another op, and the queue has no cap and no coalescing. When the canvas comes back, every queued `play` starts at once in one frame. Expected: a bounded queue, or ops dropped or coalesced while nothing can see the canvas (a `cancelAll` could at least drop what it cancels).
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts
- size: function
- cause: unbounded op queue
- confidence: likely

## The worker silently drops a frame's animator calls when it holds no scene copy
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:166 (hostSceneRender.frame)
- scenario: the first frame's `reset` fails in `mirror.apply` before the mirror holds a scene (for example, `loadScene` throws on a node function key the worker's registry lacks). That frame also carries `animations` from an `animator.play` call. `failed = scene && msg.animations ? … : []` skips them with no error, and the page does not requeue a frame's ops once it has been posted (frameSync.ts only requeues on a post that throws). After the next frame's reset succeeds, the play never happens and nothing reports it. Expected: the ops are kept until a scene exists, or reported as failed.
- evidence: read
- severity: low
- size: line
- cause: ops discarded without a scene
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
