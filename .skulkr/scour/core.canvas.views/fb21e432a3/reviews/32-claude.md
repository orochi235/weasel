## The gesture reason tag isn't clamped to the viewport, so it runs off screen near the right or bottom edge
- where: packages/core/src/canvas/GestureReason.tsx:118 (placeFixedAt)
- scenario: A drag is refused (a `reason` overlay is in flight) while the pointer is within about 290 px of the viewport's right edge, or near its bottom. The tag is placed at pointer + 14 px with no check against `innerWidth`/`innerHeight`. Its box (up to 280 px wide, `position: fixed`) then reaches past the viewport, and the refusal text is cut off or hidden exactly where an edge drag happens. It should flip to the pointer's left or top, or clamp inside the viewport.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/GestureReason.tsx
- size: function
- cause: placement never measures the tag against the viewport
- confidence: likely

## watchThemeOf keeps watching the first element it finds, even after the ref holds a different one
- where: packages/core/src/canvas/accentColor.ts:79 (watchThemeOf)
- scenario: `useChromeColor(...).changed(fn)` is subscribed while `ref.current` is canvas A. The function reads `target` once, observes A's ancestor chain, and never calls `el()` again. Later the canvas element is replaced: for example, toggling `<SceneCanvas worker>` swaps a bare `<SurfaceCanvas>` for one inside `WorkerCanvasStack`'s container. After that, theme attributes on the new element or on its new container (a `className` theme toggle, a `data-wzl-*` attribute) are never heard, so chrome colors read through `read()`, such as the entered-group frame color, go stale until something else causes a repaint. It should re-resolve `el()` when it changes, or watch whatever the ref holds.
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

<!-- done: 2 findings, files read: 20 -->
