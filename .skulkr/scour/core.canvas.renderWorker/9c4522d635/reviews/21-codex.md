## Folding by handle can change what a queued program reads
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:47 (foldAnimationOp)
- scenario: A worker program saves the AnimationHandle it starts. The page calls its proxy handle's pause(), plays a second program that reads the saved handle's isPaused() to choose what to draw, then resumes through the proxy before the next frame. The fold drops pause and the second program sees false instead of true.
- evidence: read
- severity: medium
- size: function
- cause: per-handle controls fold across arbitrary program code
- confidence: sure

## Folding discards state that cancellation callbacks can read
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:29 (supersedes)
- scenario: A live worker tween has an onCancel callback that reads animator.isPaused(). The page queues pause(), cancelKey(key), then resume() in one frame. The fold drops pause, and cancellation observes a running animator even though the page resumed only after requesting cancellation.
- evidence: read
- severity: medium
- size: function
- cause: only play is treated as a state observation barrier
- confidence: sure

## Id reads can return a frame that a resize erased
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:112 (readFrameIds)
- scenario: Paint an untiled scene, resize, and have a node's draw function throw on the resize frame. Snapshot reports that no image remains, but the id read uses cached pre-resize commands with the resized renderer and can report a hit on the empty canvas.
- evidence: read
- severity: medium
- size: line
- cause: id reads omit the cleared-canvas check
- confidence: sure

## A tiled frame does not publish the rungs its tiles use
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:97 (paintScene)
- scenario: Tile a scene layer with a group that collapses below a configured size. The tile walk applies the rung without recording it in painting.lodState, and the view walk skips the tiled layer. The page therefore sees no worker collapse for that group even though the worker can paint its collapsed representation.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts
- size: design
- cause: separate tile walk omits the published rung state
- confidence: sure

## Worker startup can stay pending forever after an unreadable ready reply
- where: packages/core/src/canvas/renderWorker/workerHealth.ts:127 (watchWorkerHealth)
- scenario: The worker opens its renderer but the ready reply produces messageerror. The startup timer sends a ping and the worker answers it. There is no timer or protocol step left to recover readiness, and status stays starting even when subsequent frames land.
- evidence: read
- severity: low
- size: function
- cause: one-shot readiness check only tests liveness
- confidence: sure

## Closing a render port can leave remaining hosts waiting forever for images
- where: packages/core/src/canvas/renderWorker/workerImages.ts:54 (loadFromPage)
- scenario: Two page ports share a host realm. The oldest peer closes its port, and a remaining host draws an SVG. Sending to the closed peer's port can succeed without delivery, so the first request never resolves and the loader never tries the remaining live peer.
- evidence: read
- severity: medium
- size: design
- cause: sequential page fallback has no request deadline
- confidence: sure

## A stack snapshot can mix an old worker frame with a newer page overlay
- where: packages/core/src/canvas/renderWorker/workerStack.ts:198 (snapshotStack)
- scenario: Request a snapshot while dragging a selection over a worker-painted scene. A worker snapshots on receipt, but the page records only live HTMLCanvasElement references and copies their pixels after every worker replies. A redraw while a worker reply is pending can put the next selection overlay into the captured image.
- evidence: read
- severity: medium
- size: function
- cause: page pixels are read after asynchronous worker replies
- confidence: sure

## Reusing a mutable view can leave the worker camera stuck
- where: packages/core/src/canvas/renderWorker/frameWriter.ts:130 (compose)
- scenario: A client pans by updating view.x on its existing View object, calls update({ view }), and then sync(). The frame writer compares the reference with its previous send and omits the view, even though the worker's structured clone still has the old x.
- evidence: read
- severity: medium
- size: function
- cause: identity comparison for a mutable camera value
- confidence: sure

## Sampling can show an image before it appears in the displayed frame
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:130 (sampleFrame)
- scenario: Draw an image whose bitmap is still decoding. Once the bitmap lands, the worker sends dirty and waits for the page's next frame. A color request in that interval re-walks the old frame against the now-ready image cache and can return the image color while the displayed pixel still shows the placeholder.
- evidence: read
- severity: medium
- size: design
- cause: frame replay uses live asset state
- confidence: sure

## Color replay ignores the worker renderer's image minification mode
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (hostSceneRender)
- scenario: Choose an explicit non-mipmap minification mode on the worker and zoom far out on a patterned raster. The worker draws with the requested mode, while colorAt uses a separate raster session with mipmaps forced on, so its sampled pixel can differ from the displayed one.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts, packages/core/src/canvas/renderSceneToPixels.ts
- size: function
- cause: sampler receives shaders but omits renderer sampling options
- confidence: sure

## A completed drag can briefly disappear from a stack's color read
- where: packages/core/src/canvas/renderWorker/useWorkerStack.ts:198 (useWorkerStack)
- scenario: A frame paints a dragged mark as a page overlay and records it on the worker at alpha zero. End the drag and call colorAt before the worker paints the commit. The page now reports no ghost ids, so the worker replays the last frame's zero alpha and the stack sample omits the mark instead of reading it in its committed position for that frame.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/paintedFrame.ts
- size: design
- cause: sampling combines live ghost ids with acknowledged frame alpha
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

<!-- done: 11 findings, files read: 27 -->
