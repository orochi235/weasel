## A refused or unverifiable frame can silently lose queued animation calls
- where: packages/core/src/canvas/renderWorker/frameSync.ts:40 (landed)
- scenario: Play an intro on a worker whose frame is dropped during message deserialization. The frame times out, the worker can still pong, and the next frame restores the scene but never starts the intro because its play was removed from the queue at send time. Recovery needs to deliver calls the worker missed without rerunning programs when only the acknowledgement was lost.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: animation delivery is tracked only until postMessage returns
- confidence: sure

## ID reads can report hits after a resize cleared the canvas
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:112 (readFrameIds)
- scenario: Paint an untiled frame, resize the canvas, then have a custom drawOne throw during the resize frame. Snapshot reports an empty canvas because cleared is true. An ID read still renders the old commands with the old view into the resized renderer and can return IDs on blank pixels.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: line
- cause: ID reads ignore the cleared flag
- confidence: sure

## An entirely tiled frame publishes no LOD choices
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:97 (paintScene)
- scenario: Tile the only visible layer and use collapseBelowPx on groups. The main scene walk skips every layer and ends with an empty LOD record. The tile walks get no copy of that record to write, so the worker reports no collapsed group even when its tile paints a stand-in. The page can pick children the canvas represented as the group.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: LOD publisher reads the walk that leaves out tile painting
- confidence: sure

## A frame that arrives before any paint makes LOD reads appear ready
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:228 (onMessage)
- scenario: The first frame takes its inputs but custom drawOne throws, or the canvas context is lost before it can render. The worker acknowledges the frame without any LOD delta. The client creates a record and lodSkips reports an empty record even though its contract calls for null until the first paint. A successful all-full frame and a failed first frame currently have the same wire representation.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: receipt of an acknowledgement is treated as evidence of paint
- confidence: sure

## A queued play can observe the wrong pause state of an existing run
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:40 (programReads)
- scenario: An intro program retains its returned AnimationHandle in the worker module. While a frame is in flight, the page pauses the intro, plays a second program that branches on intro.isPaused(), and resumes the intro. Folding drops the first pause across the second play. That program sees the intro running although the page queued it while paused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: folding treats plays as barriers only for animator-wide and keyed control
- confidence: sure

## Worker steering applies the new animation rate to time before the steering frame
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:184 (frame)
- scenario: A page follows a clock with a running animation, advances it from 100 ms to 500 ms, and queues animator.pause() before the next worker frame. The frame pauses the animator before following 500 ms, so the 400 ms since the preceding frame is charged at the paused rate. The animation should reach the 500 ms position before pausing there. Resuming similarly charges the last paused interval as running time.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerAnimations.ts
- size: design
- cause: frame time is stored before steering and applied after it
- confidence: sure

## Worker color samples use different texture filtering from the painted frame
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (hostSceneRender)
- scenario: Serve a worker with imageMinification set to linear, then zoom out on a high-frequency image and sample it. The visible renderer uses linear filtering, while the sampler's raster renderer hard-codes mipmap filtering. The sampled pixel can differ from the painted pixel. Custom flattenTolerance likewise reaches the painted renderer but never the sampling raster.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts, packages/core/src/canvas/layerSample.ts, packages/core/src/canvas/renderSceneToPixels.ts
- size: design
- cause: sampling only carries shader registration into its renderer
- confidence: sure

## Lost contexts can leave tiled ID reads describing cleared pixels after restore
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:113 (readFrameIds)
- scenario: Read IDs once on a tiled canvas to cache its replay, lose the context, and let a newer frame arrive while the context is lost. After context restoration and before the repaint, a read can use cached replayed commands and return the old IDs. The same call without the earlier ID read returns null because movedPast is checked only in the cache-miss branch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: validity of a tiled replay depends on whether a request already filled the cache
- confidence: sure

## Sampling drops worker painters registered on the mirrored scene
- where: packages/core/src/canvas/renderWorker/sampleScene.ts:56 (samplingView)
- scenario: A worker animation program registers a custom painter with nodeShapesOf(ctx.scene).register, then inserts a node that painter claims. The ordinary frame looks up the painter on the mirror. Sampling wraps the mirror in a new scene object that documentScene does not unwrap, so nodeShapesOf looks up a different registry. Sampling can use the default painter or omit the custom paint entirely.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editingSession.ts
- size: function
- cause: the selective override view loses the mirror's document identity
- confidence: sure

## Tiled page-layer ID reads can see edits before the page run paints them
- where: packages/core/src/canvas/renderWorker/workerStack.ts:125 (paintPageRun)
- scenario: A stack has a worker-painted scene plus a tiled page layer that draws selectable marks from a store. Paint it, move a mark in the store, and call readIds before the next canvas frame. On its first read of that frame, the page run's deferred drawLayers call reads the updated store and returns a hit at the new position alongside IDs from the worker's older painted frame. If the first ID read happened before the store edit, the memoized page commands instead return the old position.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: deferred ID reconstruction reads live layer state
- confidence: sure

## Disposed render hosts can retain their scenes through a port listener
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:253 (hostSceneRender)
- scenario: A shared worker hosts a canvas through a RenderPort adapter that implements addEventListener and forwards messages from a long-lived MessagePort, with no removeEventListener as the declared type permits. Disposing the host releases its renderer, but the still-registered listener closes over receive, which holds the mirror, its nodes and the rest of the render state. Repeatedly opening and closing hosts over the adapter retains each such scene for the lifetime of the port.
- evidence: read
- severity: low
- fix:
- size: design
- cause: optional listener removal leaves the disposed host reachable
- confidence: sure

## Finishing initialization leaves its watchdog ping armed
- where: packages/core/src/canvas/renderWorker/workerHealth.ts:107 (onMessage)
- scenario: With a short configured timeout, worker startup takes slightly longer than one timeout and triggers a ping. The worker then sends ready within the second interval, but an already queued expensive first frame is ahead of the ping in its inbox. Ready visibly transitions the client to running, yet the startup ping still expires and kills it even though the initialization it was checking completed. The first frame has its own request deadline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the startup timer is canceled on ready but its outstanding probe is not retired
- confidence: sure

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

<!-- done: 12 findings, files read: 27 -->
