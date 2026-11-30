## sceneContentBounds frames the copies of a copying container under a hidden ancestor
- where: packages/core/src/canvas/contentBounds.ts:35 (sceneContentBounds)
- scenario: a group with `hidden: true` holds a symmetry group (`copiesFromPose`). `shown` prunes the hidden group's subtree, so its own box is left out, but the copies loop walks every `scene.nodes` entry and checks only `flags.hidden(node)` on the copier itself and `consumed` (consumesChildren ancestors). The copier's box carried through each copy is pushed into `parts`, so zoom-to-fit and the minimap frame content `buildSceneTree` never paints (it returns at `hidesSubtree` before visiting the copier). It should skip a copier with any `hidesSubtree` ancestor, as it already skips one under a consuming ancestor.
- evidence: read
- severity: medium
- size: line
- cause: ancestor gate checks only consumesChildren, not hidden
- confidence: sure

## Override path handed to the painter in the local frame while the pose is the world pose, in a composing scene
- where: packages/core/src/canvas/derivedPath.ts:62 (sceneOverridePathOf), used by sceneDerivedPathOf:194 / withDerivedPaths:236 / withOverridePathBounds:252
- scenario: in a scene whose composition makes poses local (`composesFrames`), a path node nested in a translated group gets a pose-override `path` (an anchor drag in flight). Per `pathAsPainted`'s doc, an override path is given in the unturned box of the node's own (local) pose. `SlotDep.path` carries it from `local` to the painted pose (`pathAsPainted(shown, local, pose)`). `sceneOverridePathOf` with no `toPose` returns the raw override path, and with a `toPose` carries it only from the local shown pose to the local `toPose` answer. `withDerivedPaths` then passes that local-frame path as `derivedPath` next to the world painted `pose`, and it skips `withoutInheritedFrame` for override paths. So the dragged path paints offset by its containers' translation (and scale), and `withOverridePathBounds` culls it at that wrong place. The same question, the frame an override path is read in, gets two answers here: the dep lookup converts it and the painter path does not. The painter path should carry it to the painted pose as `SlotDep` does.
- evidence: read (depFrame.ts `pathAsPainted` doc and SlotDep); the composing-scene paint is reasoned, not run
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts
- size: function
- cause: override path never carried from local to painted frame
- confidence: likely

## A canvas refused once, for any reason, can never be painted again, even after switching backend
- where: packages/core/src/canvas/canvasRenderer.ts:198 (refuse), checked at :271 (bind)
- scenario: a canvas with `backend: 'webgpu'` on a browser without WebGPU goes to `chooseBackend` → `{ kind: 'refuse' }`, and `refuse` adds the element to the module-level `REFUSED` WeakSet. No renderer was built, so `CHOSEN` is unset, and per `CanvasProps.backend` ("read once, when its first renderer is built") changing the prop to `'webgl2'`, or a fresh lease on the same element, should work. But every later `bind` returns null at `if (REFUSED.has(canvas))` before reading the backend, and nothing ever deletes from `REFUSED`. The same thing happens after one throw from `new WeaselRenderer` on WebGPU (`createWebGPU`'s catch). The refusal should be keyed to the backend it refused, or cleared when the asked backend changes.
- evidence: read
- severity: low
- size: function
- cause: permanent per-element refusal not keyed by asked backend
- confidence: sure

## A rejected WebGPU device request is cached as "none" for the page's life
- where: packages/core/src/canvas/canvasBackend.ts:50 (rendererDevice)
- scenario: `requestRendererDevice()` rejects once, for example a transient adapter failure. The rejection handler sets `deviceState = { status: 'none' }` and nothing ever resets it, unlike the loss path, which sets it back to null so the next call asks again. From then on every `'auto'` canvas falls to WebGL 2 and every `'webgpu'` canvas is refused, and through `REFUSED` that refusal is permanent too.
- evidence: read
- severity: low
- size: line
- cause: failure state never retried
- confidence: sure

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

<!-- done: 4 findings, files read: 19 -->
