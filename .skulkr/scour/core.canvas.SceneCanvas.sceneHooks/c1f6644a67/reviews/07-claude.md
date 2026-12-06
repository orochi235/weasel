## An inline `<SceneCanvas tiles>` literal rebuilds the scene slot, its tile sources and its layers on every render
- where: packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts:46 (useSceneSlotLayers, `config` memo)
- scenario: a consumer writes `<SceneCanvas tiles={{ base: { size: 256 } }}>` (the ordinary way to pass it). `props.tiles` reaches this hook unmemoized (SceneCanvas.tsx:112 → useSceneCanvasLayers.ts:124), and it is a `useMemo` dep, so every render of the canvas re-runs `wireSceneSlotToScene`, which calls `createSceneTileSources` again (sceneSlotWiring.ts:85), and then `buildSceneLayers` builds fresh scene layers. Each render discards the tile caches and layer state built so far, so the canvas re-rasterizes its tiles on every render. Re-rendering with the same tile options should keep them. The file already keys the snap readout style by value for this reason (useSceneCanvasLayers.ts:145).
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts (or memoize `tiles` by value in useSceneCanvasLayers.ts / SceneCanvas.tsx)
- size: function
- cause: memo keyed on object identity of a prop literal
- confidence: likely

## A pick for a view id with no view registry in place skips pixel picking and LOD, though it asks with the surface's camera
- where: packages/core/src/canvas/SceneCanvas/useScenePickers.ts:367 (askedOwnView)
- scenario: a canvas with no view registry gets a press routed with a `viewId` (`pickEveryIn` / `pickBestIn` with a non-null id). `askedBy` falls back to the surface's camera plus that `viewId`, which is the surface's own view. But `askedOwnView` returns false when `!registry`, so `geometry.picking: 'pixels'` is ignored and the walk drops `lod`. With a registry present, the same unknown id counts as the surface's own view (the doc comment says "An id the canvas's view registry does not hold asks with the surface's"). Missing-registry and unknown-id cases should get the same answer; here they get opposite ones, so a click can land on a full-detail shape the canvas didn't draw at that LOD.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useScenePickers.ts
- size: line
- cause: `!registry ||` inverts the unknown-id rule
- confidence: likely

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

<!-- done: 2 findings, files read: 21 -->
