## A frame write that throws partway leaves the writer believing the worker holds changes it was never sent
- where: packages/core/src/canvas/renderWorker/frameWriter.ts:78 (createFrameWriter.write)
- scenario: a consumer's `alphaFor` (or `JSON.stringify` of a `layerVisibility` holding a BigInt/cycle, or `resolveDpr`) throws on some frame after the scene changed. By then `write` has already called `diff.next(scene)` (advancing the diff's `sent`/`token`), set `sceneVersion = version`, cleared `overridesDirty`, moved `scrollAt`, and `alphaChanges` has partly rewritten `alphas`. The exception escapes `frameSync.sync` (only `post` is inside its try), so no message goes out and nothing calls `frames.lost()`. On the next frame `version === sceneVersion`, so no scene delta is sent: the worker's copy permanently misses those node edits, overrides and scroll offsets until some unrelated reset. Should either compute the message without committing state until it is posted, or mark the writer lost when `write` throws.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderWorker/frameWriter.ts, packages/core/src/canvas/renderWorker/frameSync.ts
- size: function
- cause: writer state committed before the frame is sent; throw path not treated as lost
- confidence: likely

## The worker host replaces the realm's image loader and clears it on dispose, discarding a loader the worker module set
- where: packages/core/src/canvas/renderWorker/workerImages.ts:68 (loadFromPage), :82 (dispose)
- scenario: a worker module installs its own `setImageLoader` (auth headers, a custom scheme) and then calls `serveSceneRender()`. The first host calls `setImageLoader(loadFromPages)`, overwriting it, so raster loads ignore the consumer's loader (`loadFromPages` falls back to `loadImageBitmap`, not to the previous loader). When the last host disposes it calls `setImageLoader(null)` instead of restoring what was there. If the module sets its loader after `serveSceneRender`, SVG and `bitmapSrc` sources stop reaching the page instead. Should chain to and restore the prior loader.
- evidence: read
- severity: low
- size: function
- cause: global loader overwritten, not chained or restored
- confidence: likely

## A stack id read silently drops a canvas whose buffer size differs, reporting its pixels as misses instead of `null`
- where: packages/core/src/canvas/renderWorker/workerStack.ts:156 (readStackIds)
- scenario: during a resize the worker's last frame was painted at the old size (its next frame is in flight), so its `renderIds` buffer clamps `rect` to a different width/height (or origin `x`/`y`, which is never compared) than the top page canvas's. The merge `continue`s past it, so every pixel only the worker painted reads as 0 (nothing hit) — the very ambiguity the docstring says makes the function return `null`. A buffer that cannot be aligned should make the read `null` (or be aligned by `x`/`y`).
- evidence: read
- severity: low
- size: line
- cause: size/origin mismatch skipped rather than treated as no answer
- confidence: likely

## Files read
packages/core/src/canvas/renderWorker/WorkerCanvasStack.tsx
packages/core/src/canvas/renderWorker/WorkerSceneView.tsx
packages/core/src/canvas/renderWorker/frameSync.ts
packages/core/src/canvas/renderWorker/frameWriter.ts
packages/core/src/canvas/renderWorker/layerRuns.ts
packages/core/src/canvas/renderWorker/liveClients.ts
packages/core/src/canvas/renderWorker/protocol.ts
packages/core/src/canvas/renderWorker/requests.ts
packages/core/src/canvas/renderWorker/sceneDiff.ts
packages/core/src/canvas/renderWorker/sceneMirror.ts
packages/core/src/canvas/renderWorker/serveSceneRender.ts
packages/core/src/canvas/renderWorker/startSceneRenderWorker.ts
packages/core/src/canvas/renderWorker/statusRelay.ts
packages/core/src/canvas/renderWorker/testing/fakeWorker.ts
packages/core/src/canvas/renderWorker/testing/sceneRender.worker.ts
packages/core/src/canvas/renderWorker/useWorkerStack.ts
packages/core/src/canvas/renderWorker/workerAnimations.ts
packages/core/src/canvas/renderWorker/workerAnimator.ts
packages/core/src/canvas/renderWorker/workerHealth.ts
packages/core/src/canvas/renderWorker/workerImages.ts
packages/core/src/canvas/renderWorker/workerStack.ts

<!-- done: 3 findings, files read: 21 -->
