## watchThemeOf keeps watching the first element's ancestor chain after the ref moves to a new element
- where: packages/core/src/canvas/accentColor.ts:85 (watchThemeOf)
- scenario: `useChromeColor`'s `changed` is subscribed once (its memo is stable on `ref`), and `watchThemeOf` reads `el()` once, then observes that element's `themeScopeOf` chain. If the canvas element behind `internalCanvasRef` is replaced while the subscription lives (e.g. `worker` toggled, which swaps `<SurfaceCanvas>` for `<WorkerCanvasStack>`, or the canvas reparented into another themed subtree or shadow root), theme changes on the new element's ancestors are never heard. The entered-group frame color stays stale until something else repaints it with a fresh read. It should re-resolve `el()` and re-scope when the element changes.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target resolved once, never re-resolved
- confidence: likely

## An inline `color-scheme` change on an ancestor is not heard as a theme change
- where: packages/core/src/canvas/accentColor.ts:24 (themeChanged)
- scenario: a host flips dark mode by writing `style="color-scheme: dark"` on `<html>` or a wrapper, and its tokens are written with `light-dark()` (the repo already uses `light-dark()` in `packages/ui`). The computed `--wzl-accent` / entered-frame token changes, but `themeChanged` counts a `style` mutation only when its custom properties differ, so nothing fires and chrome keeps the old color. `watchColorScheme` covers only the system preference. It should also count a changed `color-scheme` declaration.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: line
- cause: style filter only compares custom properties
- confidence: likely

## The gesture reason tag is placed off screen near the viewport's right or bottom edge
- where: packages/core/src/canvas/GestureReason.tsx:118 (placeFixedAt)
- scenario: drag a node over a target that refuses it, with the pointer within ~300px of the window's right edge or a few lines of its bottom edge (an everyday case on a canvas that fills the window). The tag is always placed at pointer + 14px and is up to 280px wide, so it is clipped by the viewport and the refusal text can't be read. It should flip to the pointer's other side when it would overflow.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/GestureReason.tsx
- size: function
- cause: no viewport clamp or flip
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

<!-- done: 3 findings, files read: 20 -->
