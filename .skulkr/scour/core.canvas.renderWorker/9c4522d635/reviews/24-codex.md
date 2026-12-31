## The worker can discard an already acknowledged play when processing a later cancel
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:232 (hostSceneRender frame)
- scenario: A play is sent with a scene delta that the worker refuses, so the worker holds the play and acknowledges its number. The page repairs the scene, then calls the handle's cancel before sending the repaired scene. The worker folds the cancel into its held calls and deletes the already sent play. The program never runs, so any side effects in it and its onCancel are lost. The public handle only promises to elide a play when canceled before it was sent.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/foldAnimationOp.ts
- size: design
- cause: the worker applies unsent-call folding to acknowledged calls
- confidence: sure

## A repeated key cancel can leave a replacement animation running
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:49 (repeats)
- scenario: A running animation under key "fade" starts a replacement under the same key in its onCancel. Two cancelKey("fade") calls queued before the next frame should cancel the original and then the replacement. The second call is folded away because there is no intervening page play, even though the first cancel itself runs code that starts the replacement.
- evidence: read
- severity: medium
- size: function
- cause: cancel deduplication ignores runs started by cancel callbacks
- confidence: sure

## A stopped host can close image replies belonging to a new host on the same port
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:311 (hostSceneRender stop)
- scenario: Stop a host on a MessagePort and start a new host on the same open port with a fresh canvas. The old host's permanent message listener runs before the new one and closes every ImageBitmap in its image replies. The new host resolves its image loads with closed bitmaps, so page-supplied images fail to draw.
- evidence: read
- severity: medium
- size: design
- cause: late-image cleanup has no host or request ownership check
- confidence: sure

## A render failure can leave ID reads answering for pixels the renderer cleared
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:106 (paintScene)
- scenario: After a successful untiled frame, the next frame throws during command rendering, after WeaselRenderer has cleared the canvas pass. The old frame is retained and marked movedPast. readFrameIds still renders the old command list and can hit a node whose pixels were cleared. A build failure before render can safely retain the old IDs, but a failure after the canvas pass starts cannot.
- evidence: read
- severity: medium
- size: function
- cause: the last frame stays readable after a failed write to the canvas
- confidence: sure

## A refused scene replacement still overwrites the old scene's view state
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:134 (takeInputs)
- scenario: Replace the scene with one whose saved node references a registry key missing from the worker. The reset is refused and the old scene stays. The reset frame nevertheless carries complete override and scroll lists for the replacement, so empty lists clear an active drag override and scroll position on the old scene. New alpha entries can likewise dim old nodes whose IDs are reused. The worker then paints that mix.
- evidence: read
- severity: medium
- size: function
- cause: scene-relative inputs are applied after their scene reset is refused
- confidence: sure

## Tiled worker layers report collapsed nodes as drawn in full
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:99 (paintScene)
- scenario: Tile a scene layer containing a group small enough for the configured box rung. The tile bake draws the box and skips the children, but its walk records no rungs and the main walk leaves the tiled layer out. After the worker acknowledges its paint, the page treats omitted nodes as full and can pick the children the group stood in for.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts, packages/core/src/canvas/lod/rungsNow.ts
- size: design
- cause: only the untiled walk feeds the worker's rung record
- confidence: sure

## Stack ID reads can use a shader replacement the canvas has yet to paint
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:136 (readFrameIds)
- scenario: A worker module re-registers a custom shader with replace enabled and changes its alpha coverage. An ID read before the next paint refreshes the program through renderIds and can hit pixels that remain transparent in the displayed frame. Page-run IDs in the same stack have the same omission. The standalone page canvas requests drawnPrograms so its ID frame uses the program of the displayed frame.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerStack.ts
- size: line
- cause: stack ID reads omit drawnPrograms
- confidence: sure

## A sharper SVG can invalidate an image in the last frame's ID commands
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:113 (paintScene)
- scenario: An untiled frame paints an SVG using its current raster and stores the commands with that ImageBitmap. The worker image cache finishes a sharper raster and closes the superseded bitmap before the page can send the next frame. An ID read during that gap draws the cached commands and skips the closed bitmap, even though the displayed canvas still contains that image.
- evidence: read
- severity: medium
- size: design
- cause: cached commands borrow a bitmap past its image-cache lifetime
- confidence: sure

## Middle page canvases ignore the configured retention budget
- where: packages/core/src/canvas/renderWorker/useWorkerStack.ts:191 (useWorkerStack paint)
- scenario: Put a page-painted layer between two worker-painted scene layers and set retain.budget to 0. The top page renderer gets the zero budget, but the middle renderer gets frame.options, which omits retainBudget. A large middle layer can therefore still allocate retained GPU textures despite the explicit zero budget.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useCanvasPaint.ts
- size: line
- cause: per-run renderer options omit the page retention budget
- confidence: sure

## Switching between clocks at the same position loses the new clock's first advance
- where: packages/core/src/canvas/renderWorker/workerAnimations.ts:114 (reach)
- scenario: An active worker animation last followed a paused clock at 100 ms. Replace it with a clock at the same elapsed time and rate. Seek the new clock to 150 ms before the next worker frame. The resume marker at 100 clears the hosted animator's time origin, but reach treats it as a duplicate and takes no step. The first follow at 150 establishes the origin instead of advancing the active animation by 50 ms.
- evidence: read
- severity: low
- size: function
- cause: the duplicate-time shortcut survives a clock-origin reset
- confidence: sure

## Stopped clients retain animation parameters that can never be delivered
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:223 (release)
- scenario: Save a worker animator or play handle, queue a play with an animation payload while the canvas is hidden, and restart or unmount the canvas before a frame sends it. The saved animator or handle retains the queue callback and its frame sync. Release drains reads and acknowledgements, but never clears unsent or sent animation payloads. Those copies stay reachable through the old handle for as long as the application keeps it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/frameSync.ts
- size: function
- cause: the animation queues have no teardown path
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

<!-- done: 11 findings, files read: 28 -->
