# core.canvas.renderWorker

**Commit** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Defensive correctness across page and worker rendering, full and incremental scene synchronization, and immediate and queued animation calls. All 23 listed files matched the frozen commit.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 5 | 5 |

## RW-01 — Changing a layout can change the worker’s stacking order

**Severity** Medium  
**Location** `packages/core/src/canvas/renderWorker/sceneMirror.ts:71`

**Behavior.** Changing the registered layout of a group can put it above a sibling in the worker even though the page still draws that sibling on top. Overlapping pixels can also return a different pick ID.

**Evidence.** The page’s `setLayout` changes the layout in place, leaving sibling order intact. The worker applies the changed spec through `reconcileSpecs`, which treats a changed layout as a reason to remove and re-add the node. The serialized spec has no insertion index, so the node is appended. `reconcileSpecs` skips restoring the sibling order when the previous and next spec lists name the same siblings in the same order. With siblings `[A, B]`, changing only A’s layout can therefore leave the worker with `[B, A]`. A full scene load uses the serialized order.

## RW-02 — A full resync drops the configured unknown-key policy

**Severity** Medium  
**Location** `packages/core/src/canvas/renderWorker/sceneMirror.ts:40`

**Behavior.** A worker configured with `unknownKeys: 'skip'` can paint a scene initially, then stop reflecting layer or document changes once a full resync is required.

**Evidence.** The first reset calls `loadScene(json, options)`, and incremental node decoding also passes `options`. Subsequent resets call `scene.loadState(json)` without those options. `loadState` resolves registry keys using its per-call options and defaults to throwing on unknown keys. A node whose key was skipped successfully on the first frame can therefore cause every later full reset to fail before replacing the scene. `sceneDiff.ts:68`–`73` requests such a reset when serialized layers or document values change.

## RW-03 — Worker-rendered detail levels lose zoom hysteresis

**Severity** Medium  
**Location** `packages/core/src/canvas/renderWorker/serveSceneRender.ts:197`

**Behavior.** A node or collapsed group can flicker between detail levels as zoom moves around a threshold. With the same scene on the page-painted `<SceneCanvas>`, the previous level is held through the hysteresis band.

**Evidence.** The worker passes only LOD options to `buildSceneViewCommands`. It never supplies the `LodState` that `createLodWalk` uses to recover the previous frame’s rung. Without that state, each worker frame chooses from the raw thresholds. The page’s scene layer passes persistent state in `buildSceneLayer.ts:193`–`196`. The divergence applies to node and shape ladders as well as group collapse.

## RW-04 — Queue folding can change the animator state a program sees at startup

**Severity** Medium  
**Location** `packages/core/src/canvas/renderWorker/foldAnimationOp.ts:28`

**Behavior.** If `pause()`, `play(program)`, and `resume()` are queued before one frame, the program can observe an unpaused animator at startup even though the calls put its startup between pause and resume.

**Evidence.** The final `resumeAll` supersedes the earlier `pauseAll` across the intervening `play`, producing `[play, resumeAll]`. `workerAnimations.ts:67`–`76` invokes the program synchronously with the actual animator, and the animator exposes `isPaused()`. A program that selects its startup behavior from that state therefore takes a different branch when the calls share a frame.

## RW-05 — A snapshot can succeed before the first painted frame

**Severity** Low  
**Location** `packages/core/src/canvas/renderWorker/serveSceneRender.ts:216`

**Behavior.** A startup snapshot can return a blank bitmap where the worker canvas handle promises `null` until it has something to show. In a stack, that bitmap can let snapshot composition succeed while omitting the worker’s scene.

**Evidence.** Initialization creates a `Painting` with `last: null`. The snapshot handler passes the canvas to `createImageBitmap` as long as its dimensions are nonzero, even if no render has succeeded. The equivalent ID read checks `painting.last` before reading. `workerStack.ts:161`–`170` treats any returned bitmap as a valid contribution to the composite.

## Files read

- `packages/core/src/canvas/renderWorker/sceneMirror.ts`
- `packages/core/src/canvas/renderWorker/sceneDiff.ts`
- `packages/core/src/canvas/renderWorker/cloneable.ts`
- `packages/core/src/canvas/renderWorker/layerRuns.ts`
- `packages/core/src/canvas/renderWorker/WorkerSceneView.tsx`
- `packages/core/src/canvas/renderWorker/testing/sceneRender.worker.ts`
- `packages/core/src/canvas/renderWorker/requests.ts`
- `packages/core/src/canvas/renderWorker/workerAnimations.ts`
- `packages/core/src/canvas/renderWorker/statusRelay.ts`
- `packages/core/src/canvas/renderWorker/workerAnimator.ts`
- `packages/core/src/canvas/renderWorker/foldAnimationOp.ts`
- `packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts`
- `packages/core/src/canvas/renderWorker/serveSceneRender.ts`
- `packages/core/src/canvas/renderWorker/testing/fakeWorker.ts`
- `packages/core/src/canvas/renderWorker/workerStack.ts`
- `packages/core/src/canvas/renderWorker/useWorkerStack.ts`
- `packages/core/src/canvas/renderWorker/workerHealth.ts`
- `packages/core/src/canvas/renderWorker/protocol.ts`
- `packages/core/src/canvas/renderWorker/workerImages.ts`
- `packages/core/src/canvas/renderWorker/liveClients.ts`
- `packages/core/src/canvas/renderWorker/frameWriter.ts`
- `packages/core/src/canvas/renderWorker/WorkerCanvasStack.tsx`
- `packages/core/src/canvas/renderWorker/frameSync.ts`

<!-- done: 5 findings, files read: 23 -->
