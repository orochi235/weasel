## Folding queued pauses erases time the animation should spend paused
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:32 (supersedes)
- scenario: While a worker paint is in flight, pause a running tween and resume it a little later before the next frame can send. The resume removes the pause, so the worker advances through the entire interval with the tween running. Applying the two calls at their stamped times would keep the tween still during that interval. Repeated scale changes at distinct times similarly lose the earlier rate interval.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: folding compares target and operation but ignores elapsed time
- confidence: sure

## The worker discards a play already sent before its cancel
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:232 (hostSceneRender)
- scenario: Send a play in a frame that reaches the worker but whose scene is refused. The worker acknowledges the play and holds it. Cancel the handle, then let the scene reset land. The worker folds the new cancel into the held play, and the program never runs. The public cancellation contract only elides plays canceled before sending. A program that also edits the scene or starts another run loses those effects here.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/foldAnimationOp.ts
- size: function
- cause: the worker folds accepted calls with the page's unsent-play rules
- confidence: sure

## A repeated key cancel can leave a replacement run active
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:53 (repeats)
- scenario: A running program's onCancel starts a replacement tween under the same key. Queue cancelKey twice before the next frame. The first cancel walks a snapshot of the key's runs and starts the replacement. The second should cancel the replacement, but folding drops it because no page play intervened.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: function
- cause: deduplication assumes cancel callbacks cannot start runs
- confidence: sure

## Recovering a lost reply rolls back worker animation edits
- where: packages/core/src/canvas/renderWorker/sceneMirror.ts:45 (reset)
- scenario: A worker program uses its supplied scene to change a node's data. Its frame reaches the worker, but the reply is lost or times out. Recovery sends a full page snapshot, and loadState overwrites the worker's edit with the page's original data. The worker skips the replayed play by sequence number, so the edit disappears even though the page never changed that field and recovery promises the play runs once.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: recovery replaces worker-owned scene changes with page state
- confidence: sure

## Shared worker hosts resolve relative images against the wrong document
- where: packages/core/src/canvas/renderWorker/workerImages.ts:32 (loadRaster)
- scenario: Host canvases for two documents on separate ports in one worker. Both use logo.png and have different base URIs with an image at that path. The first base wins even on the second host's first paint, and the shared renderer cache then serves those pixels by the unresolved source string to both canvases. Relative SVGs have the same problem through the oldest-page-first route.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: shared image lookup omits the requesting document's base
- confidence: sure

## Worker LoD callbacks receive an empty selection in the editable canvas
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:88 (paintScene)
- scenario: Use the chart summary ladder from groupRungs.test.ts, which keeps selected children at the summary rung, in a SceneCanvas painted by a worker. Select a child while zoomed out. The page walk passes the live selection and retains the child. Worker frames carry no selection, so the summary hides the child even while it is selected.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/frameWriter.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/core/src/canvas/sceneViewRender.ts, packages/core/src/canvas/SceneCanvas/useSceneWorkerSurface.ts
- size: design
- cause: selection is missing from the worker's LoD inputs
- confidence: sure

## Tiled live layers bypass the worker's LoD fade and rung record
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:99 (paintScene)
- scenario: Enable tiles on a scene layer and zoom an animated group through a LoD threshold with a nonzero fade. Animated nodes draw live through the tiled layer. That layer receives neither the worker's LoD state nor view facts, so its live draw switches immediately without recording its rung. The frame's published LoD skips omit the group, even though the worker may have drawn a rung that skips the children.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: worker LoD state is only wired to the untiled walk
- confidence: sure

## Stopping a render client retains animation payloads it can never send
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:230 (release)
- scenario: A worker becomes unresponsive with animation plays awaiting acknowledgement and more plays queued. Keep the failed canvas mounted so its status can be inspected. Release drains frame and read requests, but both animation queues still hold their cloned params, including large typed arrays, for as long as the failed canvas keeps the client.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts
- size: function
- cause: client teardown does not clear its frame sync queues
- confidence: sure

## Files read

packages/core/src/canvas/renderWorker/WorkerCanvasStack.tsx
packages/core/src/canvas/renderWorker/WorkerSceneView.tsx
packages/core/src/canvas/renderWorker/animationStamp.ts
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

<!-- done: 8 findings, files read: 28 -->
