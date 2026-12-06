## watchThemeOf keeps watching the first element it found, so a replaced canvas element stops hearing theme changes
- where: packages/core/src/canvas/accentColor.ts:79 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …)` in `SceneCanvas` hands `changed` to the entered-group frame layer, which subscribes once. `watchThemeOf` resolves `el()` one time (at the call, or at the first document mutation while none is mounted) and then observes only that element's ancestor chain. When the canvas element is replaced under the same `SceneCanvas` (toggling `worker` swaps the plain `<canvas>` for a `WorkerCanvasStack` in another wrapper; remounting in a docking layout), the ref points at the new element, but the observer still watches the old, detached chain. A theme or class change above the new element is never heard, so the entered-group frame keeps its old color until something else repaints it with a fresh read. It should notice that `el()` now answers a different element and re-scope, the same way it does when the element first mounts.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target resolved once, never revalidated
- confidence: likely

## adapterPickSource spreads each node into a plain object, losing prototype getters and methods on class-based nodes
- where: packages/core/src/canvas/adapterPickSource.ts:47 (nodeOf)
- scenario: an adapter whose `getNode` returns class instances that expose `hidden`, `locked`, `consumesChildren`, `kind` or `layer` as prototype getters, or methods the pick walk calls on the candidate. `{ ...raw, id, pose }` copies own enumerable fields only, so `hidesSubtree(node)`, `node.locked` and `node.consumesChildren` all read `undefined` on the candidate. The result: a hidden subtree is picked, a locked node is not locked, and a consumed child is walked. The paint side guards against exactly this (`buildSceneLayer` shims over `Object.create(a)` "so a class's prototype methods stay reachable"), so the two paths answer differently for the same adapter.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: line
- cause: object spread drops prototype members
- confidence: likely

## The cfg.objects path picks an LOD rung from the world pose but culls and paints at the drawn pose
- where: packages/core/src/canvas/buildSceneLayer.ts:268 (buildSceneLayer draw, objects branch)
- scenario: with `drawnPose` set (a scene quantize rule) and `objects` given, `lod.pick(obj, pose, view)` sizes the node from `pose`, while the cull and `paintOne` use `at = drawnAt(obj, pose)`. When the quantized box differs in size from the world pose, near a rung threshold the rung is picked for a box other than the one drawn, which can flip it a frame early or late. The rung choice should read `at`, as the cull and paint do.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: pose vs drawn pose mixed in one loop
- confidence: likely

## Files read
packages/core/src/canvas/Canvas.tsx
packages/core/src/canvas/CanvasView.tsx
packages/core/src/canvas/CursorCoordsHud.tsx
packages/core/src/canvas/DrawCanvas.tsx
packages/core/src/canvas/GestureReason.module.css
packages/core/src/canvas/GestureReason.tsx
packages/core/src/canvas/ModalityHud.tsx
packages/core/src/canvas/NodeShape.ts
packages/core/src/canvas/PickHud.tsx
packages/core/src/canvas/SceneCanvas.tsx
packages/core/src/canvas/SceneViewCanvas.tsx
packages/core/src/canvas/SurfaceCanvas.tsx
packages/core/src/canvas/ViewMarker.tsx
packages/core/src/canvas/accentColor.ts
packages/core/src/canvas/adapterDerivedPath.ts
packages/core/src/canvas/adapterPickSource.ts
packages/core/src/canvas/affordanceAt.ts
packages/core/src/canvas/ambientContributions.tsx
packages/core/src/canvas/bestHitPicker.ts
packages/core/src/canvas/buildSceneLayer.ts

<!-- done: 3 findings, files read: 20 -->
