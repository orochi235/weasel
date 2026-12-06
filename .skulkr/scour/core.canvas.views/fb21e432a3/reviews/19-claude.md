# Findings: core.canvas.part1_1

## watchThemeOf pins its observed scope to the first element it finds, so a replaced or re-parented canvas stops hearing theme changes
- where: packages/core/src/canvas/accentColor.ts:71 (watchThemeOf)
- scenario: `useChromeColor(ref, …).changed(fn)` calls `watchThemeOf(() => ref.current, fn)` once per subscriber. If `ref.current` is set at that moment, `watchScope(target)` observes that element's ancestor chain, and nothing reads `el()` again. When the canvas element is replaced later, for example by toggling `<SceneCanvas worker>`, which swaps `<SurfaceCanvas>` for `<WorkerCanvasStack>` and remounts the `<canvas>`, the observer keeps watching the old, now detached element. The same happens when the canvas is moved under a different themed container. A theme, class or `data-wzl-*` change on the new ancestors then never calls `fn`. `read()` would return the new color, but nothing repaints the entered-group frame color, which stays stale until something unrelated repaints. Expected: re-read `el()` when the element is replaced or moves (or on each record, as the not-yet-mounted branch already does), and re-observe its scope.
- evidence: read (accentColor.ts; SceneCanvas.tsx:112 `useChromeColor(internalCanvasRef, …)`; Canvas.tsx `CanvasSurface` branch swap)
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target resolved once, scope never re-derived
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
