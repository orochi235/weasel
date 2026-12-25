## Color samples omit an in-progress level-of-detail fade
- where: packages/core/src/canvas/renderWorker/sampleScene.ts:53 (createSceneSampler)
- scenario: Zoom across a group rung with a fade from one solid color to another. While the worker is drawing the blend, the sampler uses a read-only LOD state with no fade records and supplies no fade clock. It redraws the destination rung at full strength even though the last painted frame still blends both.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/core/src/canvas/lod/lodState.ts
- size: design
- cause: last frame's fade progress absent from sampler
- confidence: sure

## Sampling restores ghost alpha but still uses the preview pose
- where: packages/core/src/canvas/renderWorker/sampleScene.ts:50 (createSceneSampler)
- scenario: With a pose override moving a node that the page ghosts, sampleColor restores the supplied committed alpha but builds commands from the same scene with overrides attached. It samples the moved pose even though the handle and README promise the committed location.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/core/src/canvas/sceneViewRender.ts
- size: design
- cause: committed read reuses preview geometry
- confidence: sure

## Sampling can show updates from a frame the worker never painted
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:320 (sample)
- scenario: After a successful frame, the WebGL context is lost and a node is recolored. A frame updates the mirror and then skips paint. The separate sampler sees the new color through the current mirror and old last view, although readIds declines a read while the context is lost.
- evidence: read
- severity: medium
- size: function
- cause: live inputs paired with last successful view
- confidence: sure

## Shared worker color samples can use another canvas's density
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:264 (hostSceneRender)
- scenario: Two documented MessagePort hosts paint canvases at DPR 1 and 2. After the DPR 2 canvas paints, sampling the DPR 1 canvas calls defaultDrawOne with the global DPR still at 2, so density-dependent drawing can differ from the sampled canvas's last paint.
- evidence: read
- severity: low
- size: function
- cause: shared density only set during paint
- confidence: sure

## Host disposal leaves hosted animations active
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:286 (hostSceneRender)
- scenario: A host in a shared worker plays a long-running animation whose program installs an onCancel cleanup, then its port host is disposed. The disposal path never disposes the hosted animator, so the cleanup never runs and a program retaining the animator can still request frames through the disposed host.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerAnimations.ts
- size: function
- cause: hosted animator omitted from teardown
- confidence: sure

## A typed port can continue handling messages after host disposal
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:274 (hostSceneRender)
- scenario: A RenderPort adapter implements the required postMessage and addEventListener methods. Since removeEventListener is optional, disposal leaves its callback live. A subsequent ping gets a pong, and a new init can open a renderer that the already-disposed host will never release.
- evidence: read
- severity: low
- size: design
- cause: optional listener removal with no stopped guard
- confidence: sure

## Snapshot can return a bitmap before the first frame
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:257 (hostSceneRender)
- scenario: Call snapshot after ready on a nonzero-sized canvas before sync, or while a mounted worker view is waiting for its first visible frame. The worker copies the initialized blank canvas and returns a bitmap even though the API promises null until there is a frame to read.
- evidence: read
- severity: low
- size: line
- cause: canvas allocation used as frame readiness
- confidence: sure

## Canceling all can silently drop queued animation programs with scene effects
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:27 (supersedes)
- scenario: Queue play for a registered program that edits the worker's scene and returns no handle, then call cancelAll in the same event. The program is erased before execution even though canceling the animator has no effect on that scene edit. The same calls on two frames keep the edit.
- evidence: read
- severity: medium
- size: design
- cause: arbitrary programs treated as cancellable runs
- confidence: sure

## A cyclic data object can defeat recovery from an unrelated function field
- where: packages/core/src/canvas/renderWorker/cloneable.ts:21 (cloneablePart)
- scenario: Scene data crossing the worker boundary contains a self-linked object with a function property, as can happen when nodes carry application models. Structured clone accepts the cycle alone, but rejects the function. Recovery descends through the self-link until it overflows, and retries the entire frame without painting.
- evidence: read
- severity: medium
- size: function
- cause: clone recovery does not track visited objects
- confidence: sure

## Scene resets stop honoring the worker's unknown-key policy
- where: packages/core/src/canvas/renderWorker/sceneMirror.ts:43 (createSceneMirror)
- scenario: Configure the worker scene with unknownKeys set to skip so an unavailable registry function is omitted. Initial load and incremental specs honor the setting. Changing document values or the layer stack sends a full reset, where loadState gets no options and rejects that same key.
- evidence: read
- severity: medium
- size: line
- cause: deserialization options dropped on subsequent resets
- confidence: sure

## A tiled ID read can change the worker's remembered LOD
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (paintScene)
- scenario: Read IDs after a tiled frame while a group is transitioning rungs. The first read invokes build again with the live LOD state and frame clock, then records the new walk in the same state used for rendering. A read of the previous frame can therefore change the fade or rung state that the next paint starts from.
- evidence: read
- severity: medium
- size: function
- cause: deferred read runs a state-writing render walk
- confidence: likely

## Worker message listeners survive client disposal
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:209 (startSceneRenderWorker)
- scenario: A caller keeps its Worker object after disposing the render client. Termination stops its thread but does not remove the EventTarget callbacks installed by the client and health watcher. The retained Worker therefore still holds the old scene and client state through those closures, including after a startup failure.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/workerHealth.ts
- size: function
- cause: termination without listener removal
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

<!-- done: 12 findings, files read: 26 -->
