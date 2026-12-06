## watchThemeOf fixes the watched ancestor chain at first resolution, so a canvas element that is replaced or moved stops hearing theme changes
- where: packages/core/src/canvas/accentColor.ts:72 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …).changed(fn)` is subscribed once; `watchThemeOf` reads `el()` at that moment (or at the first attribute mutation while null) and observes only that element's ancestors from then on. If the ref later holds a different element (`<Canvas>` toggling `worker`, so `CanvasSurface` swaps a `<SurfaceCanvas>` for a `WorkerCanvasStack`, or a canvas remounted under a different themed container), a `data-wzl-*`/class/custom-property change on the new element's ancestors never calls `fn`, so `read()` keeps serving the old color until something else repaints the chrome with a fresh read. Should re-resolve the scope when `el()` stops matching `target`.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: scope captured once, never re-checked against el()
- confidence: likely

## A theme switched by an attribute outside `data-wzl-*` / `class` is not heard
- where: packages/core/src/canvas/accentColor.ts:17 (THEME_ATTRIBUTE / themeChanged)
- scenario: an app that sets dark mode with `data-mode="dark"` or `data-theme="dark"` on a wrapper and a stylesheet rule `[data-theme=dark] { --wzl-accent: … }` flips the attribute; `themeChanged` rejects the record (regex matches only `data-wzl-` and `class`), so `useChromeColor`'s `changed` never fires and the canvas's entered-group frame color (SceneCanvas `frameColor`) stays the light theme's. The doc comment promises "a theme, mode or class attribute changing on it or anything above it". Any attribute on an ancestor can retarget a selector; filtering by name is a guess that misses ordinary theming conventions (both apps/chart and apps/draw put `data-mode` on their roots).
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: line
- cause: attribute-name allowlist narrower than the documented contract
- confidence: likely

## adapterPickSource copies nodes by spread, so a class-instance node's getter-defined `hidden`/`locked`/`consumesChildren` are lost and a hidden node is picked though not painted
- where: packages/core/src/canvas/adapterPickSource.ts:47 (nodeOf)
- scenario: a `SelectAdapter` whose `getNode` returns instances of a class with `get hidden()` / `get locked()` on the prototype: `{ ...raw, id, pose }` keeps only own enumerable fields, so `hidesSubtree(node)` sees no `hidden` and `node.locked` is undefined. The paint walk reads the adapter's node directly and skips the hidden subtree, so the pick walk returns ids that are not on screen and lets locked nodes be grabbed. Reading the gates off `raw` (and building the candidate without discarding the prototype) would agree with painting.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: line
- cause: object spread drops prototype getters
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
