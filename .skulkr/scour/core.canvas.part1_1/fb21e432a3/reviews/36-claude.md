## watchThemeOf stays bound to the first element it found; a replaced or moved canvas stops hearing theme changes
- where: packages/core/src/canvas/accentColor.ts:79 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …)` in SceneCanvas passes `() => ref.current`, but `watchThemeOf` reads it once at subscribe time (or once at the first document mutation) and then observes only that element's ancestor chain. When the `<canvas>` behind the ref is replaced (CanvasSurface switching between a plain SurfaceCanvas and a worker stack when `worker` toggles, or a remount under a different themed parent/portal), the observer keeps watching the old, detached element's chain. A `data-wzl-theme`/class change above the new element fires nothing, so the entered-group frame keeps its old color until something else repaints and re-reads it. It should re-resolve `el()` when the observed element disconnects, or watch the document while the target is detached.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target captured once, never re-resolved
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

<!-- done: 1 findings, files read: 20 -->
