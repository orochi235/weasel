## Cancelling a queued multi-run program drops its uncancelled runs
- where: packages/core/src/canvas/renderWorker/foldAnimationOp.ts:36 (foldAnimationOp)
- scenario: Register a worker program that starts two tweens and returns the first handle, as WorkerAnimation permits. Play it and call cancel on the returned page handle before the next frame. Folding drops the whole play, so the second tween never starts even though the handle only controls the first tween.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerAnimations.ts, packages/core/src/canvas/renderWorker/workerAnimator.ts
- size: design
- cause: queue equates a program with its returned handle
- confidence: sure

## A noncloneable field in cyclic scene data stalls rendering
- where: packages/core/src/canvas/renderWorker/cloneable.ts:21 (cloneablePart)
- scenario: Put a plain object with a self-reference and a callback in a node's data. A frame containing that data fails structured cloning. The fallback descends the same noncloneable self-reference repeatedly until it throws, so even the cloneable portions of the scene never cross and frameSync requests another failed send.
- evidence: read
- severity: medium
- size: function
- cause: fallback traversal lacks cycle tracking
- confidence: sure

## Hosting on a MessagePort leaves inbound messages queued
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:284 (hostSceneRender)
- scenario: Pass a fresh MessageChannel port to hostSceneRender in a worker and send init from the peer. The host installs an event listener without starting the port. Init and frames stay queued, so the host never sends ready or paints.
- evidence: read
- severity: medium
- size: function
- cause: MessagePort listener registration does not activate delivery
- confidence: sure

## Disposing a host can leave its message handler active
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:274 (hostSceneRender)
- scenario: Host through a typed RenderPort adapter that offers addEventListener and postMessage but omits the optional removeEventListener. Dispose, then send a ping or another init through the adapter. The handler still answers or opens a new renderer, and a second disposal returns without releasing it.
- evidence: read
- severity: medium
- size: design
- cause: optional listener removal without a disposal guard
- confidence: sure

## Snapshot returns a blank bitmap before the first frame
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:257 (hostSceneRender)
- scenario: Start the client with a positive-sized canvas and call snapshot before sync, or immediately after ready. The initialized canvas is copied even though it has no painted frame. The handle promises null before it shows anything.
- evidence: read
- severity: low
- size: line
- cause: snapshot tests canvas dimensions instead of frame availability
- confidence: sure

## Color sampling can read changes from a failed frame
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:315 (sample)
- scenario: Successfully paint a scene, then change its layers or node colors and send a frame whose extra commands cause rendering to throw. The last successful view remains recorded, but a later sample rebuilds with the new mirror, alphas and layer inputs. It can return a color from the rejected frame rather than from the last successful frame.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts
- size: design
- cause: last-frame view is paired with live mutable inputs
- confidence: sure

## A failed paint can publish LOD decisions the canvas never showed
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:252 (hostSceneRender)
- scenario: Paint an expanded group, zoom out far enough to select a collapsed rung, and have a draw command throw during rendering. Building commands already updated LodState. The acknowledgement still publishes the collapsed rung, so the page can skip children in hit testing while the last successful frame was expanded.
- evidence: read
- severity: medium
- size: function
- cause: LOD state is published independently of paint success
- confidence: sure

## A lost LOD acknowledgement can leave page picking out of sync
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:252 (hostSceneRender)
- scenario: The frame that collapses a group lands, but its drawn reply triggers messageerror on the client. The client resets the scene on its next send. If the group stays collapsed, the worker has already recorded that rung as sent and emits no enter. The page can keep picking children of the collapsed group.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts, packages/core/src/canvas/renderWorker/protocol.ts, packages/core/src/canvas/lod/lodSkips.ts
- size: design
- cause: reverse deltas have no resynchronization on reply loss
- confidence: sure

## A silent worker can stay in starting status without a frame
- where: packages/core/src/canvas/renderWorker/workerHealth.ts:96 (watchWorkerHealth)
- scenario: Mount an offscreen or zero-sized view with a worker module that never installs its render host. There is no ready message, and the view sends no frame while invisible or unsized. The timeout that would fail the worker only starts after an ordinary request times out, so status stays starting indefinitely.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts
- size: function
- cause: init has no readiness deadline
- confidence: sure

## Worker event listeners survive disposal and failed setup
- where: packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts:209 (startSceneRenderWorker)
- scenario: Keep the Worker reference given to startSceneRenderWorker, then dispose the client or trigger a transfer failure by passing a canvas with a context. Termination leaves the registered EventTarget callbacks on the retained Worker. Those callbacks keep the client's inputs and request state reachable after teardown.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/workerHealth.ts
- size: function
- cause: termination without listener removal
- confidence: sure

## Color sampling drops the worker's custom shader programs
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:201 (hostSceneRender)
- scenario: Supply a shader through the worker's shaders option and return a command that uses it from drawOne. The display renderer registers the program. Sampling uses an independent raster renderer with no registration for that program, so it cannot reproduce the shader's color.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts, packages/core/src/canvas/layerSample.ts, packages/core/src/canvas/renderSceneToPixels.ts, packages/core/src/canvas/renderSceneToPixelsTypes.ts
- size: design
- cause: sampler omits the display renderer's shader setup
- confidence: sure

## Sampling a shared worker host can use another host's pixel density
- where: packages/core/src/canvas/renderWorker/serveSceneRender.ts:315 (sample)
- scenario: Host two canvases at DPR 1 and 2 in the same worker. Paint the DPR 2 canvas last, then sample the DPR 1 canvas. The sampler passes DPR 1 to its raster plan, but its drawOne sees the global DPR 2 left by the other host. Density-dependent draw code can rebuild different commands for the sample.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/sampleScene.ts
- size: function
- cause: frame density is stored in a shared global
- confidence: sure

## Undeliverable image requests leave waiters in the host
- where: packages/core/src/canvas/renderWorker/workerImages.ts:54 (loadFromPage)
- scenario: Serve through a RenderPort adapter whose image request send throws when the connection has closed. Each image load rejects through the Promise executor but leaves its waiter in the map, and no reply can remove it. Loading additional sources accumulates entries until host disposal.
- evidence: read
- severity: low
- size: line
- cause: send failure does not roll back the registered waiter
- confidence: sure

## Queued animation params can change after validation
- where: packages/core/src/canvas/renderWorker/workerAnimator.ts:37 (workerAnimator)
- scenario: Call play with an editable options object and reuse it for a second call before the next frame, changing a value between calls. Both operations carry the same object reference and both programs get the second value. The structured clone already made for validation is discarded.
- evidence: read
- severity: medium
- size: line
- cause: queue keeps mutable caller-owned params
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

<!-- done: 14 findings, files read: 26 -->
