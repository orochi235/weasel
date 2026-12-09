# Findings: core.canvas.SceneCanvas.part2_2

No defect I would defend to a fixer turned up in the listed files. Candidates traced and cleared (read):

- `readoutEntries` / `enteredGroupFrame` anchored to `selectionOverlay` or `pathEditingOverlay` while that slot is `null`: `composeOrderedLayers` (`packages/core/src/canvas/layerOrder.ts:84-99`) emits before/after children for every standard slot whether or not it has a layer, so they still paint.
- `useChromeRules` mutating `presetChromeRules`' result: `mergeByKey` returns a fresh object, so no preset's static rules are polluted.
- `documentLayersOf` with `layerOrder`: render-layer ids are `scene:<id>` (`sceneLayerKey`), and `layerOrder` is in the same keyed form (`layerSample.test.ts:88`).
- Gesture hit-test vs painted resize handles: `SceneCanvasInput.tsx:185-186` hands the dispatcher `overlay.resizeHandles`' radius and edges, so the two agree.
- `hiddenChromeOf`'s `createPart` is WeakMap-keyed (no unbounded cache); `chromeBox` calling `drawnBoundsScene` per call returns one cached object per scene.
- `useSceneStandardActions` forwards every `SceneCanvasSnap` field the snap dep reads (`readout`/`readoutStyle` go to the layers hook).
- `liveZoomAction` wraps an `immediate` invoker, which is what `createViewportZoomAction` builds; `ViewportWheelPanOptions` and `TouchZoomOptions` carry no function fields that `JSON.stringify` keying would drop.
- viewportProp's "0.1–8 clamp" matches `DEFAULT_MIN_ZOOM` / `DEFAULT_MAX_ZOOM`.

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
