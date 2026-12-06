## adapterPickSource ignores layer locks, so a node on a locked layer is pickable without a Scene
- where: packages/core/src/canvas/adapterPickSource.ts:67 (adapterPickSource → order/visit)
- scenario: an adapter-only consumer whose `getLayers()` reports `{ id: 'bg', visible: true, locked: true }` and a node on `bg`. `nodeGates` (the "one place" the lock is answered, which this source's doc says it mirrors) locks every non-page node on a locked layer, so a scene-backed pick skips it. Here `isLocked = lockedAbove || node.locked === true` never reads the layer, and `PickAdapter.getLayers` doesn't even type `locked`, so `isLocked` answers false and the node can be clicked, moved and marquee-selected.
- evidence: read (compared with packages/core/src/core/scene/nodeGates.ts:93-95, 198-202)
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: function
- cause: lock decision duplicated, layer half dropped
- confidence: likely

## watchThemeOf binds to the element it first finds and never follows a replaced one
- where: packages/core/src/canvas/accentColor.ts:76 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …)` subscribes once. `el()` is re-read only while it answers null. When the canvas element is later replaced, for example toggling `worker` so `CanvasSurface` swaps the plain `<SurfaceCanvas>` for a `WorkerCanvasStack` (whose wrapper elements are new ancestors), the observer keeps watching the old, detached element's ancestor chain. A theme attribute or inline token set on the new wrapper never fires `fn`, so the entered-group frame color stays stale until something else triggers a read.
- evidence: read
- severity: low
- size: function
- cause: target resolved once, never re-checked
- confidence: likely

## buildSceneLayer's `objects` path paints nodes flagged `hidden`
- where: packages/core/src/canvas/buildSceneLayer.ts:279 (buildSceneLayer → draw, `cfg.objects` loop)
- scenario: a caller passes `objects` made of scene nodes, one of them `{ hidden: true }`. The hierarchical path prunes it (buildSceneTree goes through the `nodeGates` rule `hidesSubtree`), but the flat loop only skips `hideIds()` and the LOD `'none'` rung, so the hidden node is painted. The same node list painted through the adapter would not show it.
- evidence: read
- severity: low
- size: line
- cause: missing hidesSubtree gate on flat path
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
