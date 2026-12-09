## A canvas that painted with WebGPU is refused for good when its device is lost during a GPU restart
- where: packages/core/src/canvas/canvasBackend.ts:96 (chooseBackend)
- scenario: a canvas with `backend: 'auto'` (or `'webgpu'`) took WebGPU, so `CHOSEN` holds `'webgpu'`. The device is lost (driver reset, GPU process restart). `bind` sees `gone`, frees the renderer and rebuilds. `rendererDevice()` asks again, and while the GPU restarts the adapter request answers no device (the module comment says so, and `NONE_RETRY_MS` exists to ask again after it). `want` is the chosen `'webgpu'`, not `'auto'`, so `chooseBackend` returns `refuse`, and `createRenderer` records `refuse(canvas, asked, …)` in `REFUSED`. Every later `bind` stops at `isRefused(canvas, asked)` before reaching `chooseBackend`, so the canvas paints nothing for the rest of its life even once a device is available again a second later. The answer should stand only as long as the no-device answer does: wait or return null without recording a refusal, so the retry after `NONE_RETRY_MS` can rebuild.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasBackend.ts, packages/core/src/canvas/canvasRenderer.ts
- size: function
- cause: a temporary no-device answer recorded as a permanent refusal
- confidence: likely

## drawnBoundsScene boxes a nested node's pose-override path in its local frame in a composing scene
- where: packages/core/src/canvas/derivedPath.ts:317 (drawnScenes, derivedPathOf)
- scenario: the scene composes frames, and node `c` sits under a group translated by (500, 0). A pose override carries a path for `c` (for example a path edit in flight). `derivedPathOf(id)` calls `pathOf(node)` with no pose. `sceneOverridePathAt` documents that with no pose the override path stays in the node's local box, so the path comes back near the origin. `drawnBoundsOf` then boxes that path (`derivedBoundsOf` → `boundsOfPath(path)`), and `turnedBy` only turns it about the frame's center and does not move it by the parent's translation. So selection chrome, resize and align for `c` sit 500 units off the drawn shape. A `dependsOn` path from the same function is in world, because it is built from painted poses, so the one hook answers two frames. It should carry the override path to the painted pose, as `withDerivedPaths` and `withOverridePathBounds` do by passing `pose`.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts, packages/core/src/canvas/drawnBounds.ts (derivedPathOf would need the pose)
- size: function
- cause: override path read without the painted pose
- confidence: likely

## buildSceneTree computes a container's copies from its world pose, not the pose it is drawn at
- where: packages/core/src/canvas/buildSceneTree.ts:228 (visitBelow / visit, copiesOf(node, pose))
- scenario: a scene with an output grid (`drawnPose` set) holds a symmetry group whose `copiesFromPose` depends on its pose. The walk paints the group, culls it and clips it at `drawn`. Its comment says "One pose for everything the node draws", yet it computes the copies (both in `visitBelow` and in the `pushUnderCopies` stand-in) from the unsnapped `pose`. `copiesWithin` and `sceneContentBounds` document that copies are computed from "the pose it is painted at". So the copies land off-grid relative to the group's own paint and clip, and zoom-to-fit frames them where they are not painted.
- evidence: read
- severity: low
- size: line
- cause: `pose` used where `drawn` is meant
- confidence: likely

## Files read
packages/core/src/canvas/buildSceneTree.ts
packages/core/src/canvas/canvasBackend.ts
packages/core/src/canvas/canvasBackendContext.ts
packages/core/src/canvas/canvasExtension.ts
packages/core/src/canvas/canvasProps.ts
packages/core/src/canvas/canvasRefusals.ts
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

<!-- done: 3 findings, files read: 20 -->
