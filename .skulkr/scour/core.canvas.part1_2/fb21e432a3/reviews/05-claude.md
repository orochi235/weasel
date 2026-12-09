# Findings: core.canvas.part1_2

## A brief "no WebGPU device" answer permanently refuses a canvas that paints with WebGPU, so it never paints again after a device loss
- where: packages/core/src/canvas/canvasBackend.ts:91 (chooseBackend), packages/core/src/canvas/canvasRenderer.ts:229 (createRenderer)
- scenario: a canvas asks for `'auto'` (or `'webgpu'`) and builds a WebGPU renderer, so `CHOSEN` records `'webgpu'`. The device is lost. `bind` sees `gone`, frees the renderer and calls `forgetLostDevice`. The next `chooseBackend` call has `want = chosen = 'webgpu'` and requests a new device. While the GPU restarts there is no adapter, so `deviceState` becomes `{ status: 'none' }`. That is the case `NONE_RETRY_MS` exists for ("No adapter is also the answer while a lost GPU restarts"). On the next bind, `chooseBackend` returns `{ kind: 'refuse' }` because `want` is no longer `'auto'`. `createRenderer` then calls `refuse(canvas, asked, …)`, which records the refusal in `REFUSED` for good. From then on every `bind` returns null at `isRefused(canvas, asked)`, so the device is never asked for again even once the GPU is back, and the canvas stays blank. It cannot fall back to WebGL 2 either, because it already holds a WebGPU context. The same happens on first build when `asked === 'webgpu'` and the first device request answers none during a GPU restart. The expected behavior is to treat `'none'` as retryable (wait or return null without recording a refusal) until the retry window has passed.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasBackend.ts, packages/core/src/canvas/canvasRenderer.ts, packages/core/src/canvas/canvasRefusals.ts
- size: function
- cause: a transient no-device answer is recorded as a permanent refusal
- confidence: likely

## sceneContentBounds counts the copies of a container under a hidden ancestor, so zoom-to-fit and the minimap frame content nothing draws
- where: packages/core/src/canvas/contentBounds.ts:37 (sceneContentBounds)
- scenario: a hidden group H contains a symmetry group S (`copiesFromPose`) with visible children. `shown` prunes H's whole subtree from the root boxes, as `hidesSubtree` does in `buildSceneTree`. But the copies loop over `scene.nodes` only checks `flags.hidden(node)` on S itself and `consumed(node.id)`. It never checks whether an ancestor hides the subtree, so S's copies of its children are still pushed into `parts`. Zoom-to-fit and the minimap then frame an area where nothing is painted. The expected behavior is to skip S the same way `consumed` skips an operand: check its ancestors for `hidesSubtree`.
- evidence: read
- severity: medium
- size: line
- cause: hidden-ancestor gate missing from the copies loop
- confidence: sure

## drawnBoundsScene boxes a nested node's pose-override path in its local box while the pose it is handed is the world one
- where: packages/core/src/canvas/derivedPath.ts:316 (drawnScenes, derivedPathOf)
- scenario: the scene composes frames, and node N sits in a group translated by (100, 0). A reshape gesture publishes a pose override with a `path` for N. `drawnScenes.derivedPathOf(id)` calls `pathOf(node)` with no pose. `sceneOverridePathAt` returns the override path untouched when `pose === undefined`, which is the path in N's own (local) box. `drawnBoundsOf` → `derivedBoundsOf` boxes that local path and turns it by `derivedFrameOf(id, worldPose)`. The selection chrome is therefore drawn 100 units left of where `withDerivedPaths` paints the node: paint carries the same path into the world box through `carryBoxPath(path, ownPoseOf(node), pose)`. A path that a node derives through `dependsOn` is already in painted coordinates, so only the override-path case is off. The expected behavior is to carry the override path into the box of the `pose` it is boxed at, as paint does.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/drawnBounds.ts
- size: function
- cause: override path not carried to the drawn pose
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
