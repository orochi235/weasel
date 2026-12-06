# Findings: core.canvas.SceneCanvas.part2_2

## Snap readout and slops halos fall beneath the selection chrome when the path-editing overlay slot is off
- where: packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts:157 (useSceneCanvasLayers, `overlayAnchor`)
- scenario: `layers={{ pathEditingOverlay: null }}` (a canvas that does not edit paths) with `snap.readout` on. `overlayAnchor` falls back to `'dispatcherOverlay'`, which is anchored `after: 'effectSources'`, i.e. between the scene and `selectionOverlay`. So `snapReadout` (and `slopsDebug` after it) paint under the selection outline, the handles and the entered-group frame. When the slot is on, the same layers paint above the selection chrome, because `pathEditingOverlay` sits `after: 'selectionOverlay'`. With both slots null the anchor is `'effectSources'`, also below the chrome. Turning off an unrelated slot moves the readout's z-order. The slops halos are worse off: they are meant to show the chrome's hit regions on top of the chrome.
- evidence: read (composeOrderedLayers in canvas/layerOrder.ts emits customs at their anchor. `dispatcherOverlay`, `pathEditingOverlay`, `effectSources` and `snapReadout` are custom keys, and STANDARD_SLOTS is grid/cellHighlight/scene/selectionOverlay)
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts
- size: line
- cause: fallback anchor chain ignores the z-position of what it falls back to
- confidence: likely

## `doubleClickNames` is rebuilt every render on a canvas with `routing={[]}`, which churns the surface view inputs
- where: packages/core/src/canvas/SceneCanvas/useScenePicking.ts:113 (useScenePicking, `doubleClickNames` memo)
- scenario: `kindOfNode` is `undefined` when routing is opted out (useNodeKinds returns undefined without `kindOf`). `kindOfNode ?? (() => undefined)` builds a new function on each render, so the memo's deps change every render and `doubleClickNames` gets a new identity each time. `useSurfaceViewInputs` lists `doubleClickNames` as a dep, so the `SurfaceViewInputs` object handed to every `<CanvasView>` is also rebuilt on every render of the canvas. Everything keyed on it rebuilds too. Expected: a stable namer while scene, kinds and entered group are unchanged.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useScenePicking.ts
- size: line
- cause: inline fallback lambda in memo deps
- confidence: sure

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
