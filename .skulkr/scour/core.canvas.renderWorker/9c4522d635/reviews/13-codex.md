## A cyclic node payload prevents an otherwise recoverable frame from reaching the worker
- where: packages/core/src/canvas/renderWorker/cloneable.ts:21 (cloneablePart)
- scenario: A scene node stores an object that refers back to itself and contains a callback. While stripping the callback after a DataCloneError, cloneablePart revisits the cyclic object until the stack overflows. The frame retry sends nothing and schedules the same attempt. The supported fields should cross and the callback should be dropped.
- evidence: read
- severity: medium
- size: function
- cause: recursive clone fallback has no visited-object tracking
- confidence: sure

## Worker color sampling uses live gesture overrides
- where: packages/core/src/canvas/renderWorker/sampleScene.ts:49 (createSceneSampler)
- scenario: A rectangle has a temporary drag pose. WorkerSceneView's handle promises to sample it at its stored position, but the sampler builds commands against the mirror with that pose override still installed. The temporary position can contribute color and the committed position can return transparent. The stack's alpha patch also leaves pose, path and data overrides in effect.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: sampling reuses the preview-enabled scene walk
- confidence: sure

## Snapshot returns a blank bitmap before the first render
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:257 (hostSceneRender)
- scenario: Start a worker on a nonzero-sized canvas and call snapshot before the host sends its first frame, such as while the view is offscreen. The worker snapshots the initialized backing store and returns a bitmap despite the handle promising null before anything is shown.
- evidence: read
- severity: low
- size: line
- cause: snapshot is gated by backing size alone
- confidence: sure

## Stopping a render client leaves its listeners attached to the Worker
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:209 (startSceneRenderWorker)
- scenario: An owner retains its Worker reference to monitor it and disposes the render client or catches a setup failure. The anonymous message listener still retains the client closure and its scene through the Worker, and the health listeners remain registered too. Terminating the worker stops its execution while those listeners remain on the page-side event target.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerHealth.ts
- size: design
- cause: teardown never removes worker event listeners
- confidence: sure

## A render port without listener removal can still accept init after teardown
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:274 (hostSceneRender)
- scenario: A type-correct RenderPort wrapper supplies postMessage and addEventListener only. After the returned stop function runs, dispatching an init through the still-installed listener opens another renderer and posts ready. The idempotent stop function cannot dispose this new renderer.
- evidence: read
- severity: medium
- size: design
- cause: optional listener removal and an unguarded listener
- confidence: sure

## A failed stack snapshot can abandon bitmaps from other runs
- where: packages/core/src/canvas/renderWorker/workerStack.ts:187 (snapshotStack)
- scenario: One worker snapshot request throws synchronously while posting or returns a rejected promise after another worker has accepted its request. The stack exits before entering the cleanup block. The other snapshot can still resolve with a transferred bitmap that nobody closes.
- evidence: read
- severity: low
- size: function
- cause: cleanup begins after all snapshot requests succeed
- confidence: sure

## Stopping a render host leaves its animations active
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:287 (hostSceneRender)
- scenario: A shared worker starts a program that subscribes to an external source and removes that subscription on animation cancellation. Closing its render port releases painting resources but never disposes the hosted animator. The program receives no cancellation, retains the subscription, and can retain the stopped host and scene.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerAnimations.ts
- size: design
- cause: host teardown omits the animator lifecycle
- confidence: sure

## Color sampling drops the visible crossfade between LOD rungs
- where: packages/core/src/canvas/renderWorker/sampleScene.ts:53 (createSceneSampler)
- scenario: Zoom across a group rung threshold with LOD fading enabled, then sample a pixel where the outgoing and incoming rungs have different colors. The display frame blends the rungs, while the sample uses readingLodState with no fade clock or fade record and draws a single rung. The returned color can jump while the canvas is still fading.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/lodState.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: sampler remembers rung selection but loses the drawn transition
- confidence: likely

## A throwing image request leaves its waiter registered for the life of the host
- where: packages/core/src/canvas/renderWorker/workerImages.ts:50 (loadFromPage)
- scenario: A shared render host uses a port whose postMessage throws after a transport failure. The image request rejects and the loader can move to another host, but the failed request remains in the first host's waiting map. Further image loads can keep adding entries until that host is disposed.
- evidence: read
- severity: low
- size: function
- cause: failed sends do not roll back the waiter
- confidence: sure

## A refused frame can consume animation commands before the scene they target arrives
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:214 (frame)
- scenario: An animation program reads a newly inserted node, and the frame that inserts it and plays the animation fails to apply the scene delta while an older mirror still exists. The worker invokes the program against the older mirror and removes the play from its queue. Recovery resends the scene without the animation, so the node arrives but its animation never runs.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts
- size: design
- cause: animation commands run even when their scene input was refused
- confidence: sure

## Drawing-layer group warnings accumulate for the lifetime of a mounted stack
- where: packages/core/src/canvas/renderWorker/workerStack.ts:84 (groupsFor)
- scenario: An editor repeatedly creates and removes layer groups with unique ids that cover worker-painted scene layers. Every historical id remains in warnedGroups even after its group is removed and the stack restarts. Memory grows with editing history instead of the current groups.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/useWorkerStack.ts
- size: function
- cause: warning deduplication retains removed group ids
- confidence: sure

## A tiled frame's ID read can use a newer scene than the pixels on screen
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (paintScene)
- scenario: Paint a tiled scene, then change a node and let the next draw throw, for example in a custom drawOne. The previous successful frame still supplies the ID-read closure, but the closure lazily builds from the same mutable mirror now holding the newer scene. The ID read can return null from the same exception, or name geometry that the recorded frame never painted.
- evidence: read
- severity: medium
- size: design
- cause: deferred command rebuild captures live state as a frame snapshot
- confidence: sure

## Color reads on shared hosts can use another canvas's pixel ratio
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:315 (sample)
- scenario: Two render ports in one worker paint at different explicit DPRs. After the second host paints, the first host receives a color read. Its custom drawOne, or the density-sensitive default drawing path, reads the second host's global devicePixelRatio, even though the sampler sets its raster dimensions from the first host. Pixel-snapped output can differ from the first host's displayed frame.
- evidence: read
- severity: medium
- size: function
- cause: frame paint sets shared density but sampling does not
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

<!-- done: 13 findings, files read: 26 -->
