# Findings: core.canvas.part1_2

## A canvas that took WebGPU is refused for good when the device is briefly unavailable after a loss
- where: packages/core/src/canvas/canvasBackend.ts:94 (chooseBackend)
- scenario: canvas mounts with `backend: 'auto'` and paints with WebGPU, so `CHOSEN` = `'webgpu'`. The GPU process restarts and the device is lost: `deviceState` → null, and the next `bind` frees the renderer and waits on `requestRendererDevice()`, which answers null while the GPU restarts (the case the comment on `NONE_RETRY_MS` names). State becomes `{status:'none'}`. On the next bind `want` is `chosen` = `'webgpu'` rather than `'auto'`, so the result is `{kind:'refuse'}`. `createRenderer` then calls `refuse(canvas, 'auto', …)`, and from then on `bind` returns null at `isRefused(canvas, asked)` before it ever asks for a device again. The canvas stays blank for the rest of its life, even once a device is back a second later. It should wait and retry after `NONE_RETRY_MS`, the retry that `rendererDevice` already supports. An explicit `'webgpu'` canvas goes through the same path.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasBackend.ts, packages/core/src/canvas/canvasRenderer.ts
- size: function
- cause: a temporary "no device" is recorded as a permanent refusal
- confidence: likely

## drawnBoundsScene places a pose-override path wrongly for a child in a scene whose frames compose
- where: packages/core/src/canvas/derivedPath.ts:318 (drawnScenes.derivedPathOf / derivedFrameOf)
- scenario: the scene composes frames, and a node inside a moved or turned group carries a pose override with a `path` (an anchor-edit preview, for example). `withDerivedPaths` paints that path with `derivedPathOf(node, pose)`: it is carried from the node's local box to its painted world box (`carryBoxPath`), and `withoutInheritedFrame` is skipped, so the path is drawn with the full painted turn. `drawnScenes.derivedPathOf` calls `pathOf(node)` with no pose, so `sceneOverridePathAt` returns the path still in the node's local box. Then `derivedFrameOf` turns it by the node's own frame alone (`derivedFramePose`). As a result, `drawnBoundsOf` boxes the node at its local coordinates, off by the container's translation and turn, while the paint sits in world coordinates. Selection chrome and alignment sit away from the shape for as long as the override lasts. The fix is to pass the pose through and carry the override path the same way paint does, without applying the own-turn-only frame to it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts, packages/core/src/canvas/drawnBounds.ts
- size: function
- cause: bounds and paint resolve the override path in different frames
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

<!-- done: 2 findings, files read: 20 -->
