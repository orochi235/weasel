# Findings: core.canvas.SceneCanvas.part2_2

No defect I would defend to a fixer survived checking. Candidates traced and cleared:

- `selectionOverlay` custom entry losing `after`/`before` in `useSceneCanvasLayers`: standard slots ignore anchors in `composeOrderedLayers` (`layerOrder.ts`), so nothing is lost.
- `documentLayersOf` filtering `layerVisibility` by render-layer id: scene layers are ids `scene:<id>`, the same namespace `<Canvas>` uses (`sceneLayerPaint.ts`).
- `useChromeRules` mutating `defaults`: `presetChromeRules` returns a fresh object each call.
- `useViewportActions` keying on `JSON.stringify`: `ViewportWheelPanOptions` and `TouchZoomOptions` have no function fields, and zoom reads its latest config at run time.
- `useViewportWithoutView` warning on `edgePan`: `SceneCanvasInput` gates edge pan on `viewOn`, so the warning is accurate.
- Hit radius resolved twice (`useSceneCanvasLayers` vs `useChromeAffordances`): both use `targetSizesPx(targetScale, useTargetBasePx()).handle` with the same override, so they agree.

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
