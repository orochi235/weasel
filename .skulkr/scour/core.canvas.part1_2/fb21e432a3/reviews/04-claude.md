## A WebGPU canvas whose device is lost is refused for good if the GPU is still restarting when it rebuilds
- where: packages/core/src/canvas/canvasBackend.ts:94 (chooseBackend), packages/core/src/canvas/canvasRenderer.ts:228 (createRenderer)
- scenario: a canvas painting with WebGPU (asked `'auto'` or `'webgpu'`) loses its device. `subscribeDeviceLost` fires `restored.emit`, the next `bind` sees `gone`, frees the renderer and calls `chooseBackend`. `deviceState` is null, so a new device request goes out and the bind waits. While the lost GPU restarts, `requestRendererDevice` answers no adapter (the case `NONE_RETRY_MS` is there for), so the state becomes `'none'`. On the next bind, `want` is `CHOSEN`'s `'webgpu'` (not `asked`), so `chooseBackend` returns `refuse`. `createRenderer` then calls `refuse(canvas, asked, …)`, which writes the refusal into `REFUSED`, and every later `bind` returns null at its first `isRefused(canvas, asked)` check. The canvas stays blank for good, even after a device comes back a second later. It should wait and retry once `NONE_RETRY_MS` has passed, as the device-state comment promises.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasBackend.ts, packages/core/src/canvas/canvasRenderer.ts
- size: function
- cause: transient "no device" turned into a permanent refusal
- confidence: likely

## Zoom-to-fit counts the copies of a copying container inside a hidden subtree
- where: packages/core/src/canvas/contentBounds.ts:36 (sceneContentBounds)
- scenario: a group with `hidden: true` holds a symmetry group (which has `copiesFromPose`) with visible children. `shown` prunes the hidden group's subtree from the roots. But the copies loop walks every `scene.nodes` entry and checks only `flags.hidden(node)` on the copying container itself, plus whether an ancestor consumes children. It never checks for a hidden ancestor. So `own` (the union of the container's unhidden children) is carried through each copy into `parts`, and zoom-to-fit or a minimap frames content `buildSceneTree` never draws, because `hidesSubtree` returns at the hidden ancestor. The loop should skip a container with a hidden ancestor, as it already skips one with a consuming ancestor.
- evidence: read
- severity: medium
- size: line
- cause: hidden-ancestor gate missing from copies loop
- confidence: sure

## drawnBoundsScene answers a pose-override path in the node's local box where frames compose, so chrome lands off by the parent's offset
- where: packages/core/src/canvas/derivedPath.ts:322 (drawnScenes.derivedPathOf)
- scenario: in a scene whose composition makes poses local (`composesFrames`), a child of a translated group has a pose override that carries a `path` (an anchor-edit or reshape preview). `derivedPathOf(id)` calls `pathOf(node)` with no pose. `sceneOverridePathAt` then returns the override path uncarried, in the local box (its doc says "Without `pose`, the local box"). `drawnBoundsOf` → `derivedBoundsOf` boxes that path as if it were in the frame of the world `pose` it was handed, so the selection box sits at local coordinates, off by the parent's translation. A `dependsOn` path on the same function resolves through the world slot and comes back in world coordinates, so the function answers in two frames depending on where the path comes from. The override path should be carried to the pose `drawnBoundsOf` measures at (`DrawnBoundsScene.derivedPathOf` would need the pose).
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts, packages/core/src/canvas/drawnBounds.ts
- size: function
- cause: override path not carried to world box
- confidence: likely

## buildSceneTree computes a container's copies from its world pose, not the drawn pose its paint, cull and clip use
- where: packages/core/src/canvas/buildSceneTree.ts:217 (visitBelow / visit)
- scenario: with `drawnPose` set (the scene's output grid moves a node), a container's paint, rung, cull and clip all read `drawn`. But `copiesOf(node, pose)` in `visitBelow` and in the skipped-rung `pushUnderCopies` call is handed the unsnapped `pose`. A symmetry group whose copies depend on its pose position (mirror about its center) then places its copies about a point up to a grid cell away from where the group itself paints. That contradicts "One pose for everything the node draws", and `copiesWithin`'s contract ("the pose it is painted at").
- evidence: read
- severity: low
- size: line
- cause: copies read pose instead of drawn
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

<!-- done: 4 findings, files read: 20 -->
