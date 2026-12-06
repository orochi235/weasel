## adapterPickSource ignores layer locks, so a node on a locked scene layer stays pickable
- where: packages/core/src/canvas/adapterPickSource.ts:65 (adapterPickSource, order)
- scenario: an adapter whose `getLayers()` returns `{ id: 'bg', visible: true, locked: true }` and a node on `bg` with no `locked` of its own → `isLocked(node)` is false and the node is picked and dragged. `nodeGates` (core/scene/nodeGates.ts:92-95, 199-201) locks every non-page-structure node on a locked layer. The docblock says the walk locks "as `nodeGates` locks", but `isLocked` only climbs `node.locked === true`, and `PickAdapter.getLayers` is typed `{ id, visible }`, so the layer's `locked` is never read.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: function
- cause: layer lock flag not carried into the adapter walk
- confidence: likely

## watchThemeOf keeps watching the first element's ancestors after the ref moves to a new element
- where: packages/core/src/canvas/accentColor.ts:66 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …).changed(fn)` is subscribed while the canvas is mounted. Then the canvas element is replaced or reparented: `<Canvas>` toggling `worker` swaps `CanvasSurface` between a plain `SurfaceCanvas` and one nested in `WorkerCanvasStack`, or a host moves the canvas into another themed subtree. `target` is read once, and the observer stays on the old element's `themeScopeOf` chain. A theme or class change on the new ancestors never calls `fn`, so the entered-group frame color stays stale until something else repaints it with a fresh read. `el()` is only read again while `target` is null.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target element captured once, never re-read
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
