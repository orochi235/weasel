## Trim hit-test reads a flipped rect's outline two ways depending on whether the pose has a frame
- where: packages/core/src/canvas/NodeShape.ts:263 (trimmedOutlineOf)
- scenario: a rect-silhouette node with a negative width or height (flipped by a resize) and a stroke trim. With no pose frame, `trimmedOutlineOf` measures the trim along `sil`, which `findShapeSilhouette` built from `positiveBox(sil)`. Give the same node a rotation and it measures along `localSilhouette(...)`, which is the raw painter rect with no `positiveBox`, so the trim's start corner and direction differ. The trimmed span that `shapeCoversPoint` grabs then moves to a different part of the outline just because the node turned. Both paths should normalize the same way.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/NodeShape.ts
- size: line
- cause: positiveBox applied on one path only
- confidence: likely

## watchThemeOf never re-reads its element once found, so a replaced canvas keeps the old element's ancestor chain
- where: packages/core/src/canvas/accentColor.ts:79 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, ...)` calls `watchThemeOf(() => ref.current, fn)`. Once `target` is set it is never read again. The observers sit on `themeScopeOf(oldCanvas)`. Then `<SceneCanvas>` swaps the element under the ref: it toggles `worker`, so `CanvasSurface` renders a `WorkerCanvasStack` in place of a bare `SurfaceCanvas`, or the canvas is reparented. A `class`, `data-wzl-*` or inline custom-property change on the new element or its new wrapper is never heard, so the chrome color stays stale until some unrelated stylesheet or scheme change fires.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target captured once, scope never rebuilt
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
