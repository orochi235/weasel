## Folding timed pause and resume calls charges the paused interval
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:93 (foldAnimationOp)
- scenario: Pause a running animation while a frame is in flight, then resume it before the next frame is sent. The queued resume deletes the pause even though the two calls carry different times. The worker advances through the interval as running, so the animation jumps ahead by the time it should have been paused. Two changes of speed lose the first speed's interval the same way.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: folding timestamped state changes as untimed assignments
- confidence: sure

## Canceling an already sent play can erase its program
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:232 (frame)
- scenario: Send a play whose frame's scene is refused, so the host holds the call. Then cancel its returned handle while the page resends the scene. The page preserves both calls because the play was already sent. The host folds them together and runs neither, so a program that starts multiple runs or edits the scene loses effects the handle's cancel does not cover.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: applying unsent-call cancellation rules to accepted calls
- confidence: sure

## A stack snapshot can combine a newer page frame with an older worker frame
- where: packages/core/src/canvas/renderWorker/workerStack.ts:222 (snapshotStack)
- scenario: Take a snapshot during a pan just after the page paints camera C, while the worker still displays A and has B in flight. The snapshot copies C synchronously, but reads the worker after B and before C is even posted. It returns B with C, although the visible stack at the call was A with C.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameSync.ts, packages/core/src/canvas/renderWorker/useWorkerStack.ts
- size: design
- cause: snapshot has no presented-frame boundary across canvases
- confidence: sure

## Tiled worker layers leave their drawn LOD out of the pick record
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:100 (paintScene)
- scenario: Tile the only scene layer and zoom out until a group's LOD hides its children. The direct walk leaves that layer to tiles and records no rungs. The tiled painter chooses rungs through its own layer walk without the published state. The worker reports a painted frame with an empty LOD record, so a page pick consulting that record can still pick a child the worker's rendered representation hid.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: the published LOD state covers only the direct walk
- confidence: sure

## Hosts sharing a worker resolve relative raster URLs against the wrong document
- where: packages/core/src/canvas/renderWorker/workerImages.ts:31 (loadRaster)
- scenario: Host two render ports in one worker for documents with different base URIs. Both documents reference `./logo.png`, with distinct images at the two resolved URLs. A draw for the second document loads the first document's image if it exists, and the renderer's realm-wide cache caches the result under the same unresolved source for both. The second document should render its own logo.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: the loader and its cache key omit the requesting host's base
- confidence: sure

## A page override update removes unrelated worker-side pose overrides
- where: packages/core/src/canvas/renderWorker/sceneMirror.ts:89 (setOverrides)
- scenario: Play a worker program that uses its supplied scene to hold a displayed pose on node A. Then start dragging node B on the page. The next frame's page overrides clear the worker's entire override store before applying B's pose. A snaps back to its stored pose even though the program's hold is still active.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page overrides are refreshed by clearing every override writer
- confidence: sure

## A dispatch failure leaves ID reads pointing to the previous canvas contents
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:109 (paintScene)
- scenario: Successfully paint an untiled document, then add a clipped group inside seven already clipped containers. The renderer clears its canvas pass before dispatch reaches the new nesting and throws on its stencil limit. The host marks the old frame moved past but leaves it readable. Its untiled ID read still draws the old cached commands and can hit nodes the cleared or partly redrawn canvas no longer shows. The read should return no frame until a paint completes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render dispatch can invalidate the pixels before the frame record changes
- confidence: sure

## Worker LOD never receives selected children
- where: packages/core/src/canvas/renderWorker/frameWriter.ts:110 (compose)
- scenario: Use a group ladder whose coarse rung keeps selected children, as exercised in groupRungs.test.ts. Select a child and zoom out in a worker-painted SceneCanvas. The worker gets neither the initial selection nor selection updates, and its walk supplies no selected IDs. The child disappears even though the same rung keeps it visible on the page-painted canvas.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/core/src/canvas/renderWorker/paintedFrame.ts, packages/core/src/canvas/sceneViewRender.ts
- size: design
- cause: selection is absent from the worker's frame inputs
- confidence: sure

## Replacing the scene carries LOD hysteresis across documents
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:294 (update)
- scenario: Replace the scene prop with a different document using the same group ID and ladder. Choose a zoom within the ladder's hysteresis band where a new walk would switch rungs, but the old document held its previous rung. Updating the prop sends the same kind of scene reset as resending after a lost frame. The worker loads the new document into the existing mirror and reuses its LOD state, so the new document's first render depends on the unrelated document that previously occupied the canvas.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/frameWriter.ts, packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: design
- cause: the protocol conflates scene replacement with transport resynchronization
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
