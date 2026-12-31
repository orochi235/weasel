## Canceling a sent play can discard its program after a refused scene update
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:232 (hostSceneRender)
- scenario: Play a program in a frame whose scene delta is rejected, then cancel its handle before the reset retry goes out. The retry puts the cancel into the worker's held queue and removes the previously sent play. Its program side effects and cancellation callbacks never run, although the documented cancellation shortcut applies only before the play is sent.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/foldAnimationOp.ts
- size: function
- cause: worker folds sent calls with unsent cancellation rules
- confidence: sure

## A second cancel by key can leave a replacement animation running
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:49 (repeats)
- scenario: A running animation with key `intro` has an `onCancel` that starts a replacement under `intro`. Queue two calls to `cancelKey('intro')` before the next worker frame. The underlying animator snapshots the matching runs before canceling them, so the first call leaves the replacement running and the second should stop it. The fold drops the second call because it sees no intervening wire play.
- evidence: read
- severity: medium
- size: function
- cause: cancel deduplication ignores animations started by callbacks
- confidence: sure

## Pixel picking can use a shader replacement the stack has yet to display
- where: packages/core/src/canvas/renderWorker/workerStack.ts:175 (readStackIds)
- scenario: Paint a tagged shader command in a page run, replace its registered source with one that outputs lower alpha, then request ids before the redraw. With a minimum alpha between the old and new outputs, the id read can miss a visible object. The same path exists on the worker when the module replaces a shader. The regular page id reader passes `drawnPrograms: true` to use the last rendered version.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/paintedFrame.ts
- size: line
- cause: stack id reads use current shader programs
- confidence: sure

## Replacing a worker shader leaves an idle canvas showing its old source
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:203 (hostSceneRender)
- scenario: A worker module registers a replacement for a shader in its options after the canvas's first paint. An otherwise static scene produces no redraw because the worker subscribes to shape, image, tile and glyph changes only. The regular page canvas subscribes to source changes for its registered programs and repaints.
- evidence: read
- severity: medium
- size: function
- cause: missing shader-source redraw subscription
- confidence: sure

## A tiled worker layer can be picked and sampled at a different level of detail from its painted tile
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:61 (replayFrame)
- scenario: Tile a layer with a group that collapses below a pixel threshold. Zoom so the tile bake's discrete scale puts the group on one side of the threshold and the actual view puts it on the other. The tile bake chooses a rung from its own scale and leaves no record in `painting.lodState`. A sample or tiled id replay walks at the actual view scale and chooses a fresh rung, so it can return the group's children's colors or ids when the canvas drew the collapsed group, or vice versa.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts, packages/core/src/canvas/renderWorker/protocol.ts
- size: design
- cause: tiled paint does not capture its rung choices for replay
- confidence: likely

## Stack snapshots can combine page overlays and worker pixels from different frames
- where: packages/core/src/canvas/renderWorker/workerStack.ts:226 (snapshotStack)
- scenario: While the worker is busy with frame A, pan again so the page paints frame B's overlays. Frame sync marks B owed and has yet to post it. Call `snapshot` now. The page copies B immediately and the worker answers after painting A, before it can receive B. The composed bitmap places B's overlays over A's scene despite the snapshot's assumption that the already posted frames match the page runs.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/useWorkerStack.ts
- size: design
- cause: snapshots have no shared frame boundary across runs
- confidence: sure

## A disposed client keeps its queued animation payloads alive
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:223 (release)
- scenario: Retain a worker animation handle, queue a play with a large data parameter, and unmount the canvas before it sends a frame. The handle retains the queue closure and the disposed client's frame synchronizer. Release drains request waiters but leaves the unsent play and its cloned payload in memory. Sent calls whose acknowledgments never arrived are retained the same way.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/frameSync.ts
- size: function
- cause: worker teardown does not clear animation queues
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

<!-- done: 7 findings, files read: 28 -->
