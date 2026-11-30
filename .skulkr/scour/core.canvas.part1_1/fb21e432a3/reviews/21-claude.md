# Findings: core.canvas.part1_1

## adapterPickSource lets a view's layer gate replace the adapter's own `visible: false` layers, so hidden layers become pickable
- where: packages/core/src/canvas/adapterPickSource.ts:76 (adapterPickSource)
- scenario: a bare adapter whose `getLayers()` reports layer `L` as `visible: false` (so `buildSceneTree` paints nothing on it, buildSceneTree.ts:135/197/290), picked with `gates.layerIsPainted` from a view that has a `layerVisibility`/`layerOrder` map (`useViewLayerGate` returns a gate then, and that gate reads only the view's map, never the layer's `visible` flag). The spread picks `gates.layerIsPainted` *instead of* the `hiddenLayers` check, so nodes on `L` pass `passesPickGates` and are hit, selected and moved though nothing on screen shows them. `scenePickSource` answers the same question the other way: its `layerIsPainted` is "consulted after the scene's flag, never instead of it" (scenePickSource.ts:29-31). Should AND the two: `(layer) => !hiddenLayers.has(layer) && (gates.layerIsPainted?.(layer) ?? true)`.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: line
- cause: view gate replaces scene flag instead of composing with it
- confidence: likely

## watchThemeOf fixes the watched element on its first non-null read, so a canvas replaced or remounted elsewhere stops hearing theme changes
- where: packages/core/src/canvas/accentColor.ts:79 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …)` (SceneCanvas.tsx) passes `() => ref.current`, but `watchThemeOf` reads it once (or, while null, until it first answers) and then observes only that element's ancestor chain for good. When the element under the ref is replaced — `<Canvas>` switching between a plain `SurfaceCanvas` and a `WorkerCanvasStack` as `worker` toggles, or a panel host remounting the canvas into another container — theme/class/`data-wzl-*` changes on the new element's ancestors that the old chain does not share are never heard, so the entered-group frame color stays stale until something else repaints it with a fresh read. Should re-read `el()` on each callback (or when the held target is disconnected) and re-scope.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: element thunk read once, scope never refreshed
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
