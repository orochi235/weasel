# Findings: core.canvas.part1_1

## adapterPickSource ignores layer locks, so nodes on a locked layer stay pickable
- where: packages/core/src/canvas/adapterPickSource.ts:68 (adapterPickSource → order)
- scenario: a bare adapter whose `getLayers()` reports `{ id: 'bg', visible: true, locked: true }` (the shape `lockGuard.ts` reads) and a node on `bg` → `isLocked` answers false, so the node is picked, selected and moved. `nodeGates` ("the one place either question is answered") locks every node on a locked layer, and the module doc claims to lock "as `nodeGates` locks". The walk only folds `node.locked` down the parent chain, and `PickAdapter.getLayers` does not type `locked`.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts, packages/core/src/canvas/pickWalk.ts
- size: function
- cause: lock rule reimplemented without the layer half
- confidence: likely

## adapterPickSource hides a layer whose `visible` is absent, where nodeGates shows it
- where: packages/core/src/canvas/adapterPickSource.ts:74 (adapterPickSource → order)
- scenario: an adapter's `getLayers()` returns `{ id: 'a' }` with no `visible` (allowed by `GatedLayer`, which hides only on an explicit `visible: false`) → `filter((l) => !l.visible)` puts `a` in `hiddenLayers`, so nothing on it can be picked even though it paints. Should test `l.visible === false`.
- evidence: read
- severity: low
- size: line
- cause: truthiness test instead of explicit false
- confidence: likely

## PickHud's id list goes stale when the scene changes under a still pointer
- where: packages/core/src/canvas/PickHud.tsx:63 (PickHud, useHudPointer callback)
- scenario: the pointer rests over node A. A node gets moved under it, deleted, or added (by undo, a script, or a remote edit) while the view stays put → `useHudPointer` calls back only when the client or world point changes (`samePointer`), so `pickEvery` is not asked again. The HUD keeps listing the old ids until the pointer moves, though its doc says it reads what is under the cursor.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useHudPointer.ts
- size: function
- cause: refresh keyed on pointer only, not scene version
- confidence: sure

## watchThemeOf never follows a replaced element once it has resolved one
- where: packages/core/src/canvas/accentColor.ts:82 (watchThemeOf)
- scenario: `useChromeColor`'s ref (SceneCanvas's `internalCanvasRef`) resolves to canvas element E1, so the observer watches E1's scope. The canvas element is then replaced, for example when `CanvasSurface` switches between a single `<canvas>` and the worker stack. A class or `data-wzl-*` change on the new element E2 (or on any new wrapper between E2 and the old ancestors) is never heard. `el()` is reread only while `target` is null, so the chrome color stays stale.
- evidence: read
- severity: low
- size: function
- cause: target resolved once, never revalidated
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
