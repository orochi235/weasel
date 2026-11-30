# Findings: core.canvas.part1_1

## adapterPickSource picks nodes on a locked layer, which `nodeGates` locks
- where: packages/core/src/canvas/adapterPickSource.ts:59 (adapterPickSource, `order` / `isLocked`)
- scenario: an adapter whose `getLayers()` reports a layer with `locked: true` (the same layer shape `nodeGates`' `flaggedLayers` reads: `l.locked === true`). A node on that layer, with no `locked` flag of its own, is walked with `isLocked = lockedAbove || node.locked === true` → false, so `isLocked(node)` answers false and the node is clickable/draggable through a bare-adapter pick. A scene-backed pick of the same tree (`nodeGates(scene).locked`, `isNodeLocked`) answers true for every non-page-structure node on a locked layer. The doc comment promises "a node is locked when it or a node above it says so, as … `nodeGates` locks". Should also lock a node whose `layer` is in the adapter's locked layers (page structure exempt, as `ownLock` does).
- evidence: read (packages/core/src/core/scene/nodeGates.ts:90-95, 177-183)
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts (also widen `PickAdapter.getLayers`' element type to carry `locked?`)
- size: function
- cause: layer lock gate answered two ways in two places
- confidence: sure

## watchThemeOf never re-reads the element once it has one, so a remounted canvas watches the old one's scope
- where: packages/core/src/canvas/accentColor.ts:77 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …).changed(fn)` is subscribed while the canvas element A is mounted, so `target = A` and only A's ancestor chain is observed. The element is replaced (e.g. `<Canvas>`'s `CanvasSurface` switching between `SurfaceCanvas` and `WorkerCanvasStack` when `worker` toggles, or the canvas moved into another themed container). `read()` now reads the new element B, but theme attribute/inline-token changes on B's ancestors that are not A's (B's wrapper, or B's new container) are never heard, so the entered-group frame color keeps its stale value until something else repaints with a reread. The `el` thunk is only consulted while `target` is null.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target captured once, thunk never re-asked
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

<!-- done: 2 findings, files read: 20 -->
