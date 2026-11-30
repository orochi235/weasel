# Findings: core.canvas.part1_1

## watchThemeOf fixes the element's ancestor scope at first resolution, so a reparented or replaced element stops hearing theme changes
- where: packages/core/src/canvas/accentColor.ts:62 (watchThemeOf)
- scenario: `watchThemeOf(() => ref.current, fn)` resolves `target` once, either at call time or at the first mutation once `el()` answers, and then observes only `themeScopeOf(target)`, the element plus its ancestors at that moment. `el` is never read again. Two cases: (a) the element moves under a different themed container, such as a pane dragged into another dock region or a portal remount that keeps the node. (b) The getter starts answering a different element, such as the `<canvas>` swapped when `<Canvas>` switches between `CanvasSurface`'s worker stack and a single `SurfaceCanvas`, or a minimap canvas remounting. In both cases a `data-wzl-theme`/`class` change, or an inline custom-property override, on the new ancestors goes unheard. Meanwhile the observer still watches the old ancestors and the old element. Consumers (`useChromeColor` → the entered-group frame color, MinimapCanvas, createMinimapContribution, labkit's useThemeColors) keep painting the old theme's color until some unrelated stylesheet or color-scheme event fires. Expected: the scope follows the element `el()` currently answers. One way is to re-resolve `el()` on each callback and re-observe when it or its ancestor chain changed. Another is to keep a subtree observer as the null-target path already does.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target and scope captured once, never re-read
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
