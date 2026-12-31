## Queued pause and resume erase the time a run was paused
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:87 (foldAnimationOp)
- scenario: A running one-second animation follows the page clock. While a worker frame is outstanding, the caller pauses the run at 200 ms and resumes it at 400 ms. Both calls wait for the next frame. The fold drops the pause, so the worker advances through the entire 200 ms interval and can finish early. The worker's timestamped calls should preserve the pause interval.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: folding timed operations by their final state
- confidence: sure

## A late cancel can discard an animation play that already crossed to the worker
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:232 (frame)
- scenario: A previously painted scene rejects an update, so that frame's play reaches the worker and waits in held. Once its reply arrives, the page cancels the handle and the next frame successfully resends the scene. The worker folds the cancel into held and drops the earlier play, including any scene edits the program would make. The handle only promises to suppress the program when canceled before transmission. Here the worker should apply the sent play and then the cancel.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/foldAnimationOp.ts
- size: function
- cause: refolding sent operations with unsent-queue rules
- confidence: sure

## Shared render hosts resolve relative images against another page's document
- where: packages/core/src/canvas/renderWorker/workerImages.ts:32 (loadRaster)
- scenario: Two supported MessagePort hosts share a worker, one from /editor/ and one from /preview/. Both documents use logo.png with different content. A load for the preview tries the editor base first and uses its image when that URL exists. The realm cache also keys by the unresolved src, so the two logos cannot coexist as separate entries. Each host should see the image resolved against its own document.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: shared loader and cache lack host-relative source identity
- confidence: sure

## Repeated cancelKey drops a second cancellation that can still have work to do
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:83 (foldAnimationOp)
- scenario: A worker program has already started a keyed animation whose onCancel starts a replacement under the same key. The page queues two cancelKey calls before the next frame. Animator cancelByKey takes a snapshot of its current runs, so the first call only cancels the original. The fold drops the second call and leaves the replacement running, even though applying the calls in order would stop it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation assumed idempotent across consumer callbacks
- confidence: sure

## A fully tiled worker frame loses the LOD record used by page picking
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:100 (paintScene)
- scenario: Enable tiles on the worker's only scene layer and zoom out until a group takes a rung that skips its children. The command builder excludes the layer from the sole walk wired to painting.lodState and skips that walk entirely when every visible layer is tiled. The tile path receives LOD options but no state. The worker then publishes an empty rung record, so the page can pick a child the worker replaced with the group stand-in.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts
- size: design
- cause: tiled painting bypasses the published LOD record
- confidence: sure

## Worker-stack ID reads use shader programs newer than the painted frame
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:143 (readFrameIds)
- scenario: A custom shader with transparent regions finishes registering after the latest paint but before an ID read. renderIds advances pending registrations and evaluates the current shader, so it can report coverage different from the last paint. The page's normal ID reader passes drawnPrograms to use the last rendered program set. Both the worker read and the stack's page-run read omit it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerStack.ts
- size: line
- cause: drawnPrograms omitted on both stack read paths
- confidence: sure

## Worker-stack snapshots rescale new page pixels to a stale worker buffer size
- where: packages/core/src/canvas/renderWorker/workerStack.ts:231 (snapshotStack)
- scenario: Resize a worker-backed canvas while its worker still has a frame in flight. The page paints its top overlay at the new size, but paintWorkerRun only marks the resized worker frame owed. A snapshot now copies the new overlay and queues a worker read before that resized frame. The compositor takes the old bottom worker bitmap as its output size and rescales the new overlay into it, losing the current backing resolution. It should compose at the current common surface size with the same scaling the DOM applies.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: output dimensions taken from the first layer without checking its size
- confidence: sure

## Stopping a host on a reusable port breaks image replies for its replacement
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:314 (hostSceneRender stop)
- scenario: Stop a host and start a fresh host on the same open MessagePort with a fresh canvas. The old host's permanent closeLateImage listener sees every later image reply first and closes its bitmap. The new host receives the same message event and installs a closed bitmap in the image cache. Late replies from the old host need ownership checks that leave the new host's replies intact.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/workerImages.ts
- size: design
- cause: late-image listener accepts replies belonging to any host
- confidence: sure

## Stack worker routing accepts page layers it cannot paint
- where: packages/core/src/canvas/renderWorker/workerStack.ts:140 (paintWorkerRun)
- scenario: A Canvas caller supplies a CanvasWorkerSurface whose paints predicate claims a custom RenderLayer named background. The stack removes that layer from page painting, but only its id crosses as layerOrder. The worker's scene renderer recognizes scene-layer keys and has neither this RenderLayer nor its draw code, so the background disappears. The worker routing contract should only admit scene layers or supply a way for the worker to render the claimed layer.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/useWorkerStack.ts, packages/core/src/canvas/canvasProps.ts
- size: design
- cause: routing admits layer kinds outside the worker protocol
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

<!-- done: 9 findings, files read: 28 -->
