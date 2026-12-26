## A successful acknowledgement can expose LOD before the first paint
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:228 (onMessage)
- scenario: The worker receives its first frame while its WebGL context is lost. The host acknowledges with no LOD delta because nothing painted. The client nevertheless returns an empty LOD record where its API promises null until the first paint.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts, packages/core/src/canvas/renderWorker/protocol.ts
- size: function
- cause: frame receipt used as paint confirmation
- confidence: sure

## Folding a handle resume across a play hides the preceding pause from the program
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:47 (foldAnimationOp)
- scenario: One worker program starts a tween and keeps its AnimationHandle in module state. Before the next frame, the page pauses that run, plays a second program that reads the stored handle's isPaused(), and resumes the original run. Folding drops the pause, so the second program observes false where the ordered calls would give true.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: by-id controls fold across observable program execution
- confidence: sure

## A new run can consume a clock seek that preceded its play
- where: packages/core/src/canvas/renderWorker/workerAnimations.ts:106 (at)
- scenario: Follow an external clock, let the last run end, then seek forward and queue play for that frame. The worker updates its local now and runs the program before hosted.follow. The hosted animator seeds a fresh run from the last followed timestamp after going idle, so the new run can consume the seek on its first tick instead of starting at the position where play was requested.
- evidence: read
- severity: medium
- fix: packages/animator/src/createHostedAnimator.ts
- size: design
- cause: program runs before the followed timeline reaches its frame time
- confidence: likely

## Tiled worker layers omit their painted rungs from page picking
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:97 (paintScene)
- scenario: Configure tiles and a group collapse threshold on a scene layer, then zoom out until its live tile painter collapses a group. The normal walk leaves that layer out, and the tile path receives no painting.lodState. The published LOD therefore has no collapse record for the group, and page picks can reach its undrawn children.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts
- size: design
- cause: tile paint bypasses the published LOD state
- confidence: sure

## Id reads reuse old commands after the worker canvas was resized and emptied
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:113 (readFrameIds)
- scenario: An untiled frame paints, then a resize clears the canvas and the resized draw throws in the custom drawOne. Snapshot returns null, but readIds redraws the old commands into the renderer's new dimensions and returns hits for pixels the cleared canvas does not show.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: id read ignores the cleared canvas flag
- confidence: sure

## Reading a tiled frame's ids depends on whether it was read before a paint failure
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:113 (readFrameIds)
- scenario: A tiled frame paints and the next frame takes scene edits but throws while painting without a resize. A read now returns null if it must replay, but returns ids if the same earlier frame had already populated last.replayed. The last painted frame and the failure are identical in both cases.
- evidence: read
- severity: low
- fix:
- size: function
- cause: movedPast is checked only on a cache miss
- confidence: sure

## A late image answer can leave a transferred bitmap unclosed
- where: packages/core/src/canvas/renderWorker/workerImages.ts:71 (loadFromPage)
- scenario: Use hostSceneRender over a MessagePort, request a bitmap, and stop the host after the page transfers its answer but before delivery. Disposal clears the request map and detaches the receive listener, so the incoming bitmap has no owner that closes it. A late or unmatched bitmap delivered to answer is also ignored without closing.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderWorker/serveSceneRender.ts
- size: function
- cause: unmatched transfers lack disposal
- confidence: likely

## A clock subscription failure leaks an earlier subscription during worker setup
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:108 (watchInputs)
- scenario: A caller supplies a FollowedClock whose clock.subscribe succeeds but whose onFrame throws during registration. Worker setup terminates the worker, yet the already-installed clock listener is unreachable from unwatch and remains subscribed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unsubscribe handles acquired before cleanup is installed
- confidence: sure

## A failed tile paint carries the exhausted bake budget into the retry
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:97 (paintScene)
- scenario: Set a one-tile frame budget and have a custom drawOne throw once during the first bake. The tile host has already charged that bake, and the exception skips endFrame. The host's automatic retry opens the same unfinished tile frame, with its budget still exhausted. It can present stand-ins or live output for another frame instead of retrying the failed bake immediately, and it can reuse the failed frame's damage snapshot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exceptional command build leaves the tile frame open
- confidence: sure

## Returning one live animation from two plays leaves a stale handle entry
- where: packages/core/src/canvas/renderWorker/workerAnimations.ts:81 (apply)
- scenario: A registered program coalesces repeated calls by returning its existing in-flight tween handle. The page plays it twice, and both page ids enter handles. The reverse map retains only the second id, so the tween's completion removes only that entry. Repeating the sequence across successive tweens grows handles indefinitely with completed runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: many page handles mapped through a single reverse entry
- confidence: sure

## Worker color sampling ignores the main renderer's image minification setting
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:171 (hostSceneRender)
- scenario: Set imageMinification on serveSceneRender to use linear filtering and zoom out on a detailed raster image. The canvas uses that filter, but the independent raster session opened by colorAt always uses mipmaps. The sampled RGB can differ from the displayed image even with one opaque document layer and no overlays.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts, packages/core/src/canvas/layerSample.ts, packages/core/src/canvas/renderSceneToPixels.ts
- size: design
- cause: renderer sampling options omitted from raster replay
- confidence: sure

## Changing LOD options leaves already baked worker tiles at the old settings
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:97 (paintScene)
- scenario: Let a worker finish baking a layer with collapseBelowPx set, then change that option while leaving the scene, size, view, and tile size alone. The received options reach the next tile draw function, but the same tile sources and pyramids are retained, and the tiled layers have no dependency key for LOD. Cached tiles keep displaying the old collapse setting until some other event invalidates them.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts
- size: function
- cause: tile invalidation omits LOD options
- confidence: sure

## Worker color sampling draws tiled layers before the tiles show their content
- where: packages/core/src/canvas/renderWorker/paintedFrame.ts:133 (sampleFrame)
- scenario: Pause baking with tileBudget.tiles set to 0 before the first frame of a new tiled layer. An area with no tile or stand-in can be blank on screen. colorAt rebuilds the layer as live scene commands and reports a color in that area even though the last frame had no tile pixels there.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts
- size: design
- cause: replay replaces the painted tile coverage with a complete scene walk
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

<!-- done: 13 findings, files read: 27 -->
