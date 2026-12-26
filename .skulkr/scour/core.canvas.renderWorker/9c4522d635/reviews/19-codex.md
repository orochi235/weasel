## Id reads can report hits on a canvas cleared by a failed resize frame
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:110 (readFrameIds)
- scenario: Paint a rectangle, then resize the view while a custom drawOne throws. The resize clears the canvas and snapshot returns null, but readFrameIds reuses the preceding untiled commands (or cached tiled replay) with the resized renderer. It can return an id for a rectangle absent from the canvas.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: retained commands bypass resize invalidation
- confidence: sure

## Folding per-run controls changes what intervening worker programs observe
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:47 (foldAnimationOp)
- scenario: Start a run in one frame and retain its underlying AnimationHandle in the worker module. Before the next frame, pause the corresponding page handle, play a second program that branches on the retained handle's isPaused(), then resume the page handle. Folding removes the pause across play, so the program takes the running branch even though it was queued while the run was paused.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: per-run controls cross program observation boundaries
- confidence: sure

## Sanitizing an array drops its serializable metadata
- where: packages/core/src/canvas/renderWorker/cloneable.ts:37 (partOf)
- scenario: A pose override returns `Object.assign([point], { closed: true, onEdit })` as shown data for a custom painter. With the local callback present, the fallback walks only numeric indices and silently removes `closed`, so the worker's custom painter can draw an open path. An ordinary structured clone preserves the enumerable `closed` property when the callback is absent.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: array fallback copies only numeric indices
- confidence: sure

## A frame that never painted makes the page report a valid empty LoD record
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:228 (onMessage)
- scenario: The worker opens WebGL successfully, then its drawOne throws on both attempts at the first frame. The host sends drawn without lod, and the client instantiates an empty skips record on the first acknowledgment. lodSkips() returns that record even though no frame painted, which makes a stack treat this worker's LoD state as available.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/core/src/canvas/renderWorker/protocol.ts
- size: function
- cause: receipt acknowledgment doubles as first successful paint
- confidence: sure

## A sample can include an image that has never appeared in the canvas
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:61 (replayFrame)
- scenario: Paint while a raster image is decoding, so the renderer draws its loading state. Once decoding completes, the worker requests another frame from the page. A color read arriving before that frame replays with the newly ready image cache and samples the decoded image even though the canvas still shows the previous frame. A user can leave this gap open by hiding the view.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: replay consults current render resources
- confidence: sure

## Relative raster image URLs change meaning when a view moves into a worker
- where: packages/core/src/canvas/renderWorker/workerImages.ts:22 (loadFromPages)
- scenario: A document loaded at /editor/ uses an image paint with src './art.png', served from /editor/art.png. Its render worker script is bundled under /assets/. The ordinary page renderer resolves the image against the document. The worker forwards the relative string to its own fetch-based loader, which resolves it under /assets/ and fails or draws another asset. SVG sources of the same shape are delegated to the page.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts, packages/core/src/canvas/renderWorker/protocol.ts
- size: design
- cause: relative sources use the worker script base
- confidence: sure

## Two page plays returning the same underlying run leave a dead handle retained
- where: packages/core/src/canvas/renderWorker/workerAnimations.ts:82 (apply)
- scenario: Register a program that starts a long-lived run on its first play and returns that existing handle on subsequent plays while the run is active. Repeated page plays build up entries for the same underlying handle. When it ends, its animator id maps only to the most recent page id, so all earlier entries survive and can still invoke the ended handle.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: reverse handle lookup assumes one page id per animator id
- confidence: sure

## Cyclic node data crosses the channel but the mirror cannot load it
- where: packages/core/src/canvas/renderWorker/sceneMirror.ts:46 (reset)
- scenario: Create a scene with a custom node whose data refers back to itself, such as two linked records, and hand that scene to a render worker. The page can store it, the wire snapshot keeps the references, and structured clone handles the cycle. The mirror calls the saved-scene load path, where specsFromSerialized recursively detaches plain data without cycle tracking and throws. On first load, the whole scene remains blank after the retry.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/owned.ts, packages/core/src/core/scene/serialization.ts
- size: function
- cause: mirror loading uses an acyclic snapshot copier
- confidence: sure

## A single stack animation can start at different times across its worker canvases
- where: packages/core/src/canvas/renderWorker/useWorkerStack.ts:50 (fanOut)
- scenario: Two worker runs are separated by a page layer. Play one transition while the lower worker still has a frame in flight and the upper worker is free. The upper worker carries play on the next frame, while the lower worker postpones it until the acknowledgment and then starts it at that later frame's time. The same transition stays offset between the layers. This also shifts its start position when the stack follows a page clock.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/workerAnimations.ts
- size: design
- cause: fan-out queues share neither a start position nor a barrier
- confidence: sure

## Frame replay passes a different view identity to custom LoD painters
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:66 (replayFrame)
- scenario: A custom rung keeps its summary in a WeakMap keyed by NodePaintCtx.viewKey, as the paint context documents. A color read after a successful frame receives a fresh readingLodState wrapper as its viewKey. It misses the view's painted summary, and consecutive samples each start with a new key. The same discrepancy applies when a tiled id read replays the scene.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewRender.ts, packages/core/src/canvas/lod/lodState.ts
- size: function
- cause: replay-state wrapper doubles as the painter's view identity
- confidence: sure

## Tiled worker reads can use a different LoD rung from the displayed tile
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:97 (paintScene)
- scenario: A tiled layer contains a group with a custom summary rung and is shown at a zoom between tile bake scales near the rung threshold. The tile content selects its rung at the bake scale. The worker's published state only records the walk that leaves tiled layers out, and readback rebuilds at the current view zoom with no painted rung for this group. A pick can reach a child missing from the tile, and a sample can return the color of the other rung.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: tiled paint's rung choices are absent from frame readback state
- confidence: likely

## Worker mode moves the documented canvas class off the canvas element
- where: packages/core/src/canvas/renderWorker/WorkerCanvasStack.tsx:42 (WorkerCanvasStack)
- scenario: A Canvas consumer supplies className="diagram" and styles its keyboard focus with `canvas.diagram:focus-visible`. CanvasProps documents a class on the rendered canvas. When worker mode is enabled, the class goes on the wrapper div, so the focused input canvas loses the style.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/Canvas.tsx, packages/core/src/canvas/canvasProps.ts
- size: design
- cause: one class prop is repurposed to style the stack wrapper
- confidence: sure

## A stack snapshot can combine a worker's old view with the page's new overlay
- where: packages/core/src/canvas/renderWorker/workerStack.ts:199 (snapshotStack)
- scenario: Request a snapshot of a scene with a selection outline on the page's top canvas, then pan while waiting for a busy worker. The worker processes its snapshot before the pan frame and captures the old scene. The page layers in the result are live canvas references read after the reply, so their outline has already panned and no longer aligns with the snapshot.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/useWorkerStack.ts
- size: function
- cause: only the worker layers are captured at request time
- confidence: sure

## A refused scene reset discards the previous scene's alpha multipliers
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:115 (takeInputs)
- scenario: Display a dimmed node, then replace its scene with another that uses a registry key missing in the worker. Loading the reset throws before the mirror replaces the scene. The reset has already cleared the old alpha map, and the still-live old node can be repainted at full opacity although the new scene never landed.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: alpha state is cleared before the scene replacement succeeds
- confidence: sure

## Color sampling omits the worker's renderer settings
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (hostSceneRender)
- scenario: Configure the worker with a different flattenTolerance or with imageMinification set to linear, then sample on a curved edge or within a reduced high-frequency image. The canvas renderer uses the configured setting, while the sampler uses a 0.25-pixel flattening tolerance and mipmap minification. Its replay can return a different color from the configured renderer for the same commands.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts, packages/core/src/canvas/renderSceneToPixelsTypes.ts, packages/core/src/canvas/renderSceneToPixels.ts
- size: design
- cause: sampling only receives custom shaders from worker renderer options
- confidence: likely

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

<!-- done: 15 findings, files read: 27 -->
