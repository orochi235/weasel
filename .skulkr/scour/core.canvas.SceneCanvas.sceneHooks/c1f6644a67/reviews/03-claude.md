## A pick asked with a view id on a canvas with no view registry is treated as a foreign view by the pixel and LOD paths, though `askedBy` treats the same id as the surface's
- where: packages/core/src/canvas/SceneCanvas/useScenePickers.ts:376 (askedOwnView)
- scenario: no `ViewRegistry` above the canvas, `geometry.picking: 'pixels'`, and a caller asks `pickEveryIn(world, 'v1')` / `pickBestIn(world, 'v1')` (or any pick whose `PickView` carries a `viewId`). `askedBy` finds no declared view and falls back to the surface's camera, so the pick is meant to be the surface's own. Then `askedOwnView` returns false because `!registry` is true, so the id frames are skipped and the walk runs without `lod`: a click resolves against the full-detail shapes instead of what the canvas drew. The doc on `askedOwnView` says an id the registry does not hold asks with the surface's; with no registry nothing is held, so it should answer true. The condition should be `registry?.get(view.viewId)` truthy, not `!registry || …`.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useScenePickers.ts
- size: line
- cause: inverted null-registry case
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

<!-- done: 1 findings, files read: 21 -->
