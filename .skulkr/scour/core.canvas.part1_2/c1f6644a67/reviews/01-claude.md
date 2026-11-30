## A select-tool range never reaches nodes on a parallax layer
- where: packages/core/src/canvas/centersBetween.ts:27 (centersAmong)
- scenario: a scene with a layer carrying `parallax`; shift-click range from node A to node B on that layer. The query `centersAmong` hands `pickWalk` has no `inPlane`, so `queryFor(layer)` in `pickWalk` answers `null` for that plane (`q.inPlane?.(map) ?? null`) and every node on it is skipped: `boxes.get(from)` is undefined and the range is `[]`. A range across a plane and a flat layer silently drops the plane's nodes, though a point pick (which has `inPlane`) selects them. It should either carry the query into the plane, so the box is in that plane's world, or treat the plane's nodes as reachable at their painted positions.
- evidence: read (pickWalk.ts:215-224, 252-253)
- severity: medium
- fix: packages/core/src/canvas/centersBetween.ts
- size: function
- cause: query lacks inPlane
- confidence: sure

## commandRasterizer reads the raster rect off the view's diagonal alone
- where: packages/core/src/canvas/commandRasterizer.ts:47 (commandRasterizer)
- scenario: a page view (`view` argument) that rotates or skews: `sx = toRaster[0]`, `sy = toRaster[4]` are then cos·scale rather than the scale, and the `sourceRect` origin `-toRaster[6] / sx` ignores the off-diagonal terms, so `session.render` is planned over the wrong world rect and the raster is cropped/scaled wrong. A view with a negative axis (y-up page) gives a negative `sourceRect.height`. Should either reject non-axis-aligned views or plan the session from the full matrix.
- evidence: read
- severity: low
- size: function
- cause: assumes diagonal view matrix
- confidence: likely

## A lost WebGPU device can be rebuilt on before its loss handler clears the cached device
- where: packages/core/src/canvas/canvasRenderer.ts:268 (leaseCanvasRenderer bind)
- scenario: the renderer reports `isContextLost()` true as soon as the device is lost, but `deviceState` in canvasBackend.ts is reset only when `device.lost` resolves (a later microtask). A paint landing in between sees `gone`, frees the renderer, and `chooseBackend` still answers `{ kind: 'webgpu', device }` with the dead device; the new renderer is built on it and is torn down again on the next paint. Should treat a `gone` renderer's device as stale (clear `deviceState` when the device is found lost) rather than wait for the promise.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/canvasBackend.ts
- size: line
- cause: device cache cleared asynchronously
- confidence: likely

## Files read
packages/core/src/canvas/buildSceneTree.ts
packages/core/src/canvas/canvasBackend.ts
packages/core/src/canvas/canvasBackendContext.ts
packages/core/src/canvas/canvasExtension.ts
packages/core/src/canvas/canvasProps.ts
packages/core/src/canvas/canvasRenderer.ts
packages/core/src/canvas/canvasViewProps.ts
packages/core/src/canvas/centersBetween.ts
packages/core/src/canvas/commandRasterizer.ts
packages/core/src/canvas/contentBounds.ts
packages/core/src/canvas/contextAttributes.ts
packages/core/src/canvas/copiesAbove.ts
packages/core/src/canvas/defaultDrawOne.ts
packages/core/src/canvas/derivedPath.ts
packages/core/src/canvas/devtoolsLabel.tsx
packages/core/src/canvas/doubleClickTarget.ts
packages/core/src/canvas/drawEnvelope.ts
packages/core/src/canvas/drawnBounds.ts
packages/core/src/canvas/gestureBounds.ts

<!-- done: 3 findings, files read: 19 -->
