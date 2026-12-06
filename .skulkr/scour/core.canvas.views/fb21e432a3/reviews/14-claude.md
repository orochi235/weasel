# Findings: core.canvas.part1_1

## `cfg.objects` path picks LOD rungs and culls differently from the tree path
- where: packages/core/src/canvas/buildSceneLayer.ts:276 (buildSceneLayer, `draw`, objects loop)
- scenario: a slot with `objects` and a `drawnPose` (a quantize rule) or a laddered painter. The objects loop calls `lod.pick(obj, pose, view)` with the undrawn pose, then culls with `culled?.(obj, at)` whatever rung was picked. `buildSceneTree` (buildSceneTree.ts:249-255) picks the rung from the drawn pose ("one pose for everything the node draws") and culls only when the rung is `'full'` ("the cull bounds the full paint, not a coarser rung's"). So the same node can get a different rung in the two paths, and in the objects path a coarser rung's stand-in is dropped by the full paint's bounds. The two paths should answer this the same way.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: the objects loop doesn't follow the tree walk's pose/cull rule
- confidence: likely

## `watchThemeOf` keeps watching the element it first found after the ref moves to a new one
- where: packages/core/src/canvas/accentColor.ts:85 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …).changed(fn)` is subscribed while one `<canvas>` is mounted. The canvas element is then replaced, for example when `worker` toggles and `CanvasSurface` switches between `WorkerCanvasStack` and a plain `SurfaceCanvas`. `target` was fixed on the first non-null `el()`, so the observer stays on the detached old element, whose scope is now only that element. A later theme or class change on `<html>` or a wrapper never fires `fn`, and the entered-group frame color stays stale until something else repaints it with a fresh read.
- evidence: read
- severity: low
- cause: target captured once, never re-read
- size: function
- confidence: likely

## `watchThemeOf` misses stylesheet changes inside the shadow roots it says it covers
- where: packages/core/src/canvas/accentColor.ts:91 (watchThemeOf, `sheets` observer)
- scenario: a canvas mounted in a shadow root whose theme comes from a `<style>` inside that root (the usual way a web component ships its CSS). Rewriting or swapping that `<style>` changes `--wzl-accent` on the canvas, but `sheets` only observes `document.head`, so `fn` never fires. The docstring says the watch reaches across the shadow roots the element sits in; for sheets, it doesn't.
- evidence: read
- severity: low
- cause: sheet observer bound to document.head only
- size: function
- confidence: likely

## `adapterPickSource` reads gates off a spread copy, so prototype-defined `hidden`/`locked` are lost
- where: packages/core/src/canvas/adapterPickSource.ts:46 (nodeOf)
- scenario: an adapter whose `getNode` returns class instances with `hidden`, `locked` or `consumesChildren` as prototype getters. `{ ...raw, id, pose }` copies only own enumerable properties, so `hidesSubtree(node)` and `node.locked` read `undefined` on the copy. Hidden nodes are then picked and locked ones are treated as unlocked, while `buildSceneTree` calls `hidesSubtree` on the raw node and does not paint them.
- evidence: read
- severity: low
- cause: object spread drops prototype accessors
- size: line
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

<!-- done: 4 findings, files read: 20 -->
