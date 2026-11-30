## watchThemeOf keeps watching the first element's ancestor chain after the ref moves to another element
- where: packages/core/src/canvas/accentColor.ts:73 (watchThemeOf)
- scenario: `useChromeColor(ref, …).changed(fn)` is subscribed once. `watchThemeOf` reads `el()` at call time and observes that element's `themeScopeOf` chain. It only re-reads `el()` while `target` is null. If the ref later holds a different element (for example `<Canvas>` swaps between its single `<SurfaceCanvas>` and `<WorkerCanvasStack>` when `worker` toggles, or the canvas is reparented), the observer stays on the old, now detached chain. A theme class or `data-wzl-*` change on the new element, or on an ancestor that only the new chain has, is then never heard, and the entered-group frame color stays stale until a stylesheet or color-scheme change fires. It should re-read its scope when `el()` stops matching `target`.
- evidence: read
- severity: low
- size: function
- cause: target captured once, never revalidated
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
