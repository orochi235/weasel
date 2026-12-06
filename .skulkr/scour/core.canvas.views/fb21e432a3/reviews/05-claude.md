# Findings: core.canvas.part1_1

## watchThemeOf keeps watching the first element it resolves, so a replaced canvas element misses theme changes
- where: packages/core/src/canvas/accentColor.ts:81 (watchThemeOf)
- scenario: `useChromeColor(...).changed` hands `watchThemeOf` a thunk over `ref.current`. The thunk is read once when the watch starts, or again only while it still answers null. Once it resolves, the observer is pinned to that element's ancestor chain. The entered-group frame layer subscribes through `colorChanged: color.changed`. If `<Canvas>` later swaps its `<canvas>` element (for example, `worker` toggles and `CanvasSurface` switches between a plain `SurfaceCanvas` and `WorkerCanvasStack`'s top canvas, which sits in a wrapper of its own), the ref moves to the new element but the observer still watches the old, detached one, whose scope is now just itself. A later theme-class or `data-wzl-*` change on the new element's ancestors is never heard, so the frame keeps its old color until something else repaints it. The watcher should notice the ref changing, or re-resolve it, and watch the new element's scope.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target resolved once, never re-read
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
