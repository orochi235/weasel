# Findings: core.canvas.SceneCanvas.part2_2

No defect survived checking. Candidates traced and dropped:

- `useViewportActions` keys pan/touchZoom on JSON.stringify: their options are plain data (`axis`, `min`, `max`), so nothing is dropped; `viewport.zoom`'s invoker is `immediate`, so `liveZoomAction`'s wrapper keeps its timing.
- `useSceneCanvasLayers` passes an inline `nodeOf`/`frameOf` object: `usePathEditOverlayLayer` reads it through `useLatest`, so the layer is not rebuilt.
- Anchors such as `before: 'selectionOverlay'` when that slot is null: `layerOrder.ts` appends entries whose anchor is missing.
- `useSelectionOverlayLayer` with an undefined slot: `mergeLayersWithDefaults` always fills `selectionOverlay` unless it is null.
- `useSceneWorkerSurface` passes the raw `alphaFor`, without the override alpha: the worker's scene mirror carries override alpha itself.
- `hiddenChromeOf` caches through `createPart`, which is a WeakMap, so it stays bounded.

## Files read
packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasTools.ts
packages/core/src/canvas/SceneCanvas/useSceneChrome.ts
packages/core/src/canvas/SceneCanvas/useSceneColorAt.ts
packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts
packages/core/src/canvas/SceneCanvas/useScenePickers.ts
packages/core/src/canvas/SceneCanvas/useScenePicking.ts
packages/core/src/canvas/SceneCanvas/useSceneRedrawSources.ts
packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts
packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts
packages/core/src/canvas/SceneCanvas/useSceneWorkerSurface.ts
packages/core/src/canvas/SceneCanvas/useSelectionOverlayLayer.ts
packages/core/src/canvas/SceneCanvas/useSurfaceRouting.ts
packages/core/src/canvas/SceneCanvas/useSurfaceViewInputs.ts
packages/core/src/canvas/SceneCanvas/useToolKeybindings.ts
packages/core/src/canvas/SceneCanvas/useViewportActions.ts
packages/core/src/canvas/SceneCanvas/useViewportWithoutView.ts
packages/core/src/canvas/SceneCanvas/viewportProp.ts
packages/core/src/canvas/SceneCanvas/workerProps.ts
packages/core/src/canvas/SceneCanvas/worldPointAt.ts

<!-- done: 0 findings, files read: 21 -->
