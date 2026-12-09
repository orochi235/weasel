## A canvas that took WebGPU is refused for good when its device is lost while the GPU restarts
- where: packages/core/src/canvas/canvasBackend.ts:94 (chooseBackend)
- scenario: a canvas asks `'auto'` and gets WebGPU, so `CHOSEN` records `'webgpu'`. Its device is lost (driver reset, GPU process restart). The next `bind` sees `gone`, frees it and calls `createRenderer`, and `chooseBackend` reads `want = chosen = 'webgpu'`. While the GPU is coming back `requestRendererDevice` answers null ("No adapter is also the answer while a lost GPU restarts", line 34), so the state is `none` and, because `want` is no longer `'auto'`, it returns `refuse`. `createRenderer` calls `refuse(canvas, 'auto', …)`, and from then on `bind` hits `isRefused(canvas, 'auto')` at canvasRenderer.ts:291 and returns null on every paint. The canvas stays blank for good, though the 1 s `NONE_RETRY_MS` retry exists for exactly this case. It should wait, or retry once the none-answer expires, rather than refuse permanently.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasBackend.ts, packages/core/src/canvas/canvasRenderer.ts
- size: function
- cause: transient no-device answer treated as permanent refusal
- confidence: likely

## A scene's drawn bounds box a child's pose-override path in its local frame, not where it paints
- where: packages/core/src/canvas/derivedPath.ts:321 (drawnScenes `derivedPathOf`)
- scenario: the scene composes frames, and a node inside a translated group has a pose override carrying a `path` (for example, a reshape preview). `derivedPathOf(id)` calls `pathOf(node)` with no pose, so `sceneOverridePathAt` returns the override path in the node's own local box, uncarried (line 74). `drawnBoundsOf` → `derivedBoundsOf` boxes that path, then `turnedBy` turns it only about its own center by the world frame's rotation. The parent's translation and scale are never applied. Selection chrome, resize, and alignment for that node land offset by the group's transform, while the paint (`withDerivedPaths`, which passes the painted pose) draws it in the right place. Pass the pose `drawnBoundsOf` receives through, so the path is carried as the paint carries it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts, packages/core/src/canvas/drawnBounds.ts
- size: function
- cause: override path read without the painted pose
- confidence: likely

## The render walk computes a container's copies from its world pose, but paints and clips it at its drawn pose
- where: packages/core/src/canvas/buildSceneTree.ts:240 (visit / visitBelow `copiesOf(node, pose)`)
- scenario: a `drawnPose` is given (the scene's output grid moves nodes), and a container draws copies (`copiesFromPose`, such as a symmetry group). The node's rung, cull, paint and clip all read `drawn` ("One pose for everything the node draws", line 222). Its copies are computed from the unsnapped `pose`, both in `visitBelow` (line 205) and in the LOD stand-in path. So the copies' mirror or rotation axis sits off the grid-snapped container by the snap offset, and the copied children are cut by a clip in one place while being transformed about another. Use `drawn` for `copiesOf`.
- evidence: read
- severity: low
- size: line
- cause: pose vs drawn pose mixed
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
