## watchThemeOf keeps observing the first element's ancestor chain after the element is replaced or reparented
- where: packages/core/src/canvas/accentColor.ts:76 (watchThemeOf)
- scenario: `useChromeColor(ref, …).changed(fn)` runs while `ref.current` is a canvas under `.panel-a`. `target` and the observed scope are fixed then, and `el()` is read again only while `target` is null. When the canvas moves under `.panel-b`, or the ref gets a new element under a different ancestor while the subscription lives on, theme changes on `.panel-b` (a `data-wzl-theme` flip, an inline `--wzl-accent` override) are never heard. The entered-group frame color stays stale until something higher up (`<html>`/`<body>`) or a stylesheet changes. It should follow the element the ref currently holds.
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
