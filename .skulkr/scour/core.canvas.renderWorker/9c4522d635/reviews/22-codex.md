## Pause and resume queued in one frame lose the paused interval
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:30 (supersedes)
- scenario: Pause a running animation and resume it while a frame is in flight, with the calls stamped at different times. Folding removes the pause, so the worker advances through the interval the animation should have spent paused. Two distinct time-scale changes likewise lose the interval governed by the first change.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts
- size: design
- cause: timestamped transitions folded as state assignments
- confidence: sure

## Worker hosts resolve relative images against another page's document
- where: packages/core/src/canvas/renderWorker/workerImages.ts:31 (loadRaster)
- scenario: Serve two page ports in one worker from documents with bases `/editor/a/` and `/editor/b/`. Both use `logo.png` and both files exist. The second canvas can show the first page's logo because the first base that resolves wins, and the realm-wide cache keys the load by the unresolved source. Relative SVG sources have the same problem through the first successful page reply.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: image resolution and cache keys lack the requesting host's source namespace
- confidence: sure

## A refused scene replacement applies the replacement's alpha and overrides to the old scene
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:134 (takeInputs)
- scenario: Replace a displayed scene with a scene the worker cannot load because its registry lacks one of its function keys. Give the replacement a different alpha or pose override for an id used in both scenes. The worker keeps the old tree, then applies the replacement's alpha and overrides to it and paints that combination. Even a replacement with no overrides clears the old scene's overrides because every reset carries an override list.
- evidence: read
- severity: medium
- size: function
- cause: scene-dependent inputs are applied after their scene is refused
- confidence: sure

## A stack snapshot can combine canvases from different frame revisions
- where: packages/core/src/canvas/renderWorker/workerStack.ts:229 (snapshotStack)
- scenario: Pan a mixed stack while a worker frame is in flight and call snapshot after the page paints the new view but before the worker acknowledges its old frame. The worker sync only marks another frame owed. Snapshot copies the page at the new view and asks the worker for the older view, then returns the misaligned composite as a complete snapshot.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/useWorkerStack.ts
- size: design
- cause: snapshot ordering covers posted frames only
- confidence: sure

## Worker color sampling can show an image before its first painted frame
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:143 (sampleFrame)
- scenario: Let a worker paint a document while a raster used by a node is still loading. The raster lands and queues a dirty notification. Sample before the next frame paints, for example while the canvas is off-screen. The sample rebuilds commands and draws them through a separate renderer using the current image cache. It can return the newly available image color even though the last painted canvas showed its background there.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts
- size: design
- cause: replay records scene inputs but reads live paint resources
- confidence: likely

## Repeating a queued key cancellation can leave a replacement animation running
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:48 (repeats)
- scenario: A running worker animation tagged `pulse` starts a replacement with the same tag in its cancellation callback. Queue `cancelKey('pulse')` twice before the next frame. The animator snapshots the key's runs for each cancellation, so the second call should stop the replacement. The queue drops that second call because no page play was queued between the cancels, leaving the replacement running.
- evidence: read
- severity: medium
- size: function
- cause: cancellation deduplication ignores runs started by callbacks
- confidence: sure

## A stopped host closes image replies for a new host on the same port
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:311 (hostSceneRender)
- scenario: Start a host on a MessagePort, stop it with its returned function, then start another host on the still-open port with a fresh canvas. When an SVG bitmap reply arrives for the new host, the earlier host's cleanup listener closes it before the new host's listener can adopt it. The new canvas should render the transferred image.
- evidence: read
- severity: low
- size: design
- cause: late image cleanup is port-wide and survives host replacement
- confidence: sure

## Tiled worker layers omit their collapsed groups from the worker's pick record
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:99 (paintScene)
- scenario: Enable worker tiles for a scene layer containing a group with a collapsed LOD rung and zoom out until the rung replaces its children. The main walk skips the tiled layer. The separate tiled walk chooses its rung without the worker's view LOD record, so the worker reports no collapsed group for that layer. Page picking through the reported record can descend into children that the worker did not draw.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts
- size: design
- cause: the tiled draw bypasses the recorded view walk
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
