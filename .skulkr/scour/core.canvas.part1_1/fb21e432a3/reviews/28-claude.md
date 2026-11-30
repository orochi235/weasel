## Hierarchical `toPose` shim breaks adapters whose methods use private class fields
- where: packages/core/src/canvas/buildSceneLayer.ts:255 (buildSceneLayer, draw)
- scenario: a class-based adapter that keeps its tree in `#nodes` and reads it in `getChildren()` / `getLayers()`, with `cfg.toPose` set → `buildSceneTree` calls `shim.getChildren(...)`, where `shim` is `Object.create(a)`, so `this` is the shim, and `this.#nodes` throws `TypeError: Cannot read private member`. The comment promises that prototype methods stay reachable, but they run with the wrong receiver. It should bind the inherited methods to `a`, or wrap them in a forwarding object.
- evidence: read
- severity: low
- size: function
- cause: prototype shim changes method receiver
- confidence: likely

## `watchThemeOf` fixes its watched ancestor chain at first resolution, so a replaced or moved element goes unheard
- where: packages/core/src/canvas/accentColor.ts:76 (watchThemeOf)
- scenario: the canvas element is replaced (`<Canvas>`'s `CanvasSurface` swaps between a plain `SurfaceCanvas` and a `WorkerCanvasStack` when `worker` toggles), or the canvas is reparented under another themed container. The observer still watches the old element's `themeScopeOf` chain, and `el()` is never read again once a target has been found. A `data-wzl-theme` / class / inline custom-property change on the new parent chain fires nothing, so `useChromeColor` consumers (the entered-group frame color in `SceneCanvas`) keep a stale color. It should re-resolve `el()` when it no longer matches the watched target.
- evidence: read
- severity: low
- size: function
- cause: target resolved once, never rechecked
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
