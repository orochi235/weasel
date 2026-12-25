## Snapshot returns a blank bitmap before the first frame
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:257 (receive)
- scenario: Mount a worker canvas at positive dimensions while it is offscreen, then request a snapshot after ready. Init creates a nonzero canvas and the snapshot path copies it before any frame paints. The handle promises null until there is something to snapshot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snapshot checks dimensions without checking for a painted frame
- confidence: sure

## Worker event listeners survive disposal and failed setup
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:209 (startSceneRenderWorker)
- scenario: Keep the Worker returned by a factory for diagnostics, then restart the canvas or attempt startup on a canvas with an existing context. The terminated Worker still has page-side listeners closing over the scene inputs and client state. Each setup installs listeners and neither termination path removes them.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerHealth.ts
- size: function
- cause: listeners have no teardown
- confidence: sure

## Color reads use scene changes from a frame that failed to paint
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:320 (sample)
- scenario: Paint a red rectangle, then move it in a frame where a different custom drawOne throws. Before the retry, sample the rectangle's previous position. Sampling redraws the mutated mirror and can return transparency or fail, although the last painted frame showed red there.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts
- size: design
- cause: reads pair a saved view with live scene and paint inputs
- confidence: sure

## Color sampling skips the visible part of an LOD crossfade
- where: packages/core/src/canvas/renderWorker/sampleScene.ts:50 (createSceneSampler)
- scenario: Zoom across a rung threshold on a group with a nonzero fade and different colors at its two rungs. Sample during the fade. The visible frame blends both rungs, while the sampling walk has no fade clock and its read-only record has no fade hooks, so it renders only the destination rung.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/core/src/canvas/lod/lodState.ts
- size: design
- cause: the sample replays the rung without its painted transition
- confidence: sure

## Recovering a frame with cyclic data and a function exhausts the stack
- where: packages/core/src/canvas/renderWorker/cloneable.ts:21 (cloneablePart)
- scenario: Give a node typed application data that refers back to itself and has a callback. The worker send triggers the documented fallback that leaves callbacks on the page. Every visit down the self reference tries cloning the same graph, fails, and recurses again. The whole frame is dropped and the retry repeats the overflow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clone fallback never records visited objects
- confidence: sure

## A host on a fresh MessagePort never receives its first frame
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:284 (hostSceneRender)
- scenario: Use the documented per-port host with a fresh MessageChannel and send init through the peer. MessagePort listeners added via addEventListener need start() before delivery. The host never enables its port, so ready and frame replies never arrive unless the caller supplies an extra startup step.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the host registers a listener without enabling the port queue
- confidence: sure

## Releasing a loading SVG can leave the worker image request pending indefinitely
- where: packages/core/src/canvas/renderWorker/workerImages.ts:130 (answerImage)
- scenario: Switch documents and release an SVG while the worker is waiting for its first page-side decode. releaseImage removes the loading entry without a ready notification, and the abandoned decode's completion ignores the deleted entry. With no other image event the listener stays subscribed and the worker never receives an answer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: the waiter depends on notifications that cache release does not deliver
- confidence: sure

## Reading IDs can change the worker's LOD record
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (paintScene)
- scenario: Enable tiles for one layer while an untiled group is transitioning between LOD rungs. Request IDs after a frame. The tiled-frame read callback reruns build with the live LOD state and includes layers skipped by the display walk. The read can replace rung and fade records and change which nodes the worker reports as collapsed, even though the displayed canvas did not repaint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the on-demand ID pass uses the display walk's writable LOD state
- confidence: sure

## Color sampling draws the moved pose in a mirrored gesture
- where: packages/core/src/canvas/renderWorker/sampleScene.ts:50 (createSceneSampler)
- scenario: Use a worker SceneViewCanvas on a scene shared with an editor. Drag a red rectangle by setting a scene pose override, then sample its original position from the detached view. The mirror has the override and the sample walk uses it, so it misses the committed rectangle despite the handle promising the stored location. The sample walk also includes proposed insertions from the same override store.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: document sampling uses the preview-aware scene walk
- confidence: sure

## Failed frames can publish an LOD pick record for pixels never painted
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:250 (receive)
- scenario: Render a group expanded, then cross its collapse threshold on a frame whose renderer throws after the command walk. The new rung is recorded during the walk and sent in drawn, even though painting failed. The page can now skip children that were visible in the last successful paint. The first failed paint can also initialize the page's record before any frame has painted.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts, packages/core/src/canvas/renderWorker/protocol.ts
- size: design
- cause: paint completion and frame acknowledgment share an unconditional LOD update
- confidence: sure

## Folding a key cancellation across a play changes what the program sees
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:23 (supersedes)
- scenario: With an active animation keyed intro, queue cancelKey('intro'), play a program that starts its own animation only if intro is inactive, then queue cancelKey('intro') again before the next frame. The second cancellation removes the first, so the program still sees intro active and skips its animation. Applying the calls in order would have started it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: folding crosses program calls that observe animator state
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
<!-- done: 11 findings, files read: 26 -->
