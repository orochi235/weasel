## watchThemeOf keeps watching the first element's scope after the ref moves to another element
- where: packages/core/src/canvas/accentColor.ts:83 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …).changed(fn)` subscribes while the ref holds canvas A. The scope (A and its ancestors) is fixed then, since `el()` is re-read only while `target === null`. If the canvas element is replaced (e.g. `<Canvas>` switching between a bare `SurfaceCanvas` and a `WorkerCanvasStack` when `worker` toggles, which wraps the top canvas in a new element), `read()` reads the new element, but a theme class/`data-wzl-*` attribute or inline token set on the new wrapper is never heard, so the chrome color stays stale until something else repaints it. It should re-resolve `el()` when the observed target is detached, or watch the new one.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target resolved once, never re-checked
- confidence: likely

## A sized canvas's own `--wzl-surface-*` inline properties count as a theme change, so every resize fires the color watcher
- where: packages/core/src/canvas/accentColor.ts:27 (themeChanged)
- scenario: `SurfaceCanvas` writes `--wzl-surface-width`/`--wzl-surface-height` into the canvas's inline `style` (SurfaceCanvas.tsx:53-56), and that canvas is the element `useChromeColor` watches (`themeScopeOf` includes `el` itself). Dragging a panel seam that changes a `<SceneCanvas width>` prop rewrites those properties each frame; `customPropertiesOf` sees them differ, `themeChanged` answers true, and the entered-frame color is re-read and a repaint requested every frame. The filter exists precisely so per-frame inline writes don't count; layout custom properties the kit writes itself should be excluded the same way (e.g. ignore `--wzl-surface-*`).
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: line
- cause: style filter counts kit's own sizing properties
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
