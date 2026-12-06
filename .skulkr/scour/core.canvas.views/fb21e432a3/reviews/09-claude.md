## adapterPickSource picks a composing adapter's nodes at their local pose, while the scene slot paints them at the composed one
- where: packages/core/src/canvas/adapterPickSource.ts:43 (adapterPickSource, `worldPose`)
- scenario: a bare `HierarchicalAdapter` with `composePose` (framed children) but no `getWorldPose`. `buildSceneLayer` handles this case on purpose ("An adapter that composes but cannot say where a node is drawn gets the walk's fold", buildSceneLayer.ts `withAdapterDerivedPaths`/`toPoseReads`, and `buildSceneTree` folds `composePose` up the parent chain). `adapterPickSource` instead falls back to `adapter.getPose(id)`, the node's own local pose, for `order()` candidates, `poseOf`, and the derived paths it resolves through `adapterDerivedPathOf(adapter)`. A child of a translated frame is painted at parent+child but hit-tested at child alone, so clicks on what is drawn miss and clicks on empty space select it. Derived paths read off dependency poses differ the same way. The same question, where a node is, gets two answers. It should fold `composePose` the way `toPoseReads` does.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts, packages/core/src/canvas/buildSceneLayer.ts (share `toPoseReads`-style composition)
- size: function
- cause: composition fallback implemented only on the paint path
- confidence: likely

## Theme watcher fires on every canvas resize, because the canvas's own inline size variables count as a token override
- where: packages/core/src/canvas/accentColor.ts:30 (themeChanged / customPropertiesOf)
- scenario: `watchThemeOf` watches the `style` attribute of the canvas element itself (`themeScopeOf(el)` starts at `el`) and treats any change to the custom properties in it as a theme change. `SurfaceCanvas` writes `--wzl-surface-width` / `--wzl-surface-height` into that same inline style from its `width`/`height` props (SurfaceCanvas.tsx `sized`). A consumer that sizes `<SceneCanvas width height>` from a ResizeObserver, or animates a split pane, changes those variables every frame, and `fn` (the entered-frame color's `changed` listener) fires each time: a `getComputedStyle` re-read and a repaint per resize step, where no color could have changed. The variables the kit writes itself should be ignored (or only `--wzl-` tokens other than the surface size counted).
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: line
- cause: inline-style filter does not exclude the kit's own size variables
- confidence: likely

## watchThemeOf never re-reads its element once found, so a replaced canvas element keeps the old element's ancestor chain watched
- where: packages/core/src/canvas/accentColor.ts:73 (watchThemeOf)
- scenario: `target` is read once (or once mounted), and `watchScope(target)` observes that element and its ancestors for good. `useChromeColor(...).changed` passes `() => ref.current`, so the intent is a live element. When the canvas element is replaced while the subscription lives (e.g. `<SceneCanvas worker>` toggled, so `CanvasSurface` switches between a bare `SurfaceCanvas` and a `WorkerCanvasStack` wrapper, or a keyed remount), the new element sits under a different wrapper. A theme class or `data-wzl-*` attribute set on that new wrapper is never heard, and the observer keeps the detached old element's chain alive. It should re-read `el()` when it fires, or on removal of `target` from the document.
- evidence: read
- severity: low
- size: function
- cause: element captured once instead of read live
- confidence: likely

## Canvas leaves its helpers and debug sink in the caller's refs after it unmounts
- where: packages/core/src/canvas/Canvas.tsx:139 (CanvasInner, insertion effect)
- scenario: the insertion effect writes `helpersRef.current = helpersForLayers` and `debugSinkRef.current = debugSink` on every commit, but has no cleanup. After the `<Canvas>` unmounts (or remounts under a new key), the caller's refs still hold helpers closed over the dead canvas's `viewRef`, `gateRef` and layers, so a reader that checks `helpersRef.current` for "is a canvas mounted" gets a stale yes and reads torn-down state. Teardown should null both refs.
- evidence: read
- severity: low
- size: line
- cause: missing effect cleanup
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

<!-- done: 4 findings, files read: 20 -->
