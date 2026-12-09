## In worker mode, `colorAt` samples (and the page ghosts paint) the kit's `defaultDrawOne`, not what the worker paints
- where: packages/core/src/canvas/SceneCanvas/useSceneColorAt.ts:38 (useSceneColorAt)
- scenario: `<SceneCanvas worker={...}>` whose worker module registers its own `drawOne` (custom node kinds, custom fills). `WorkerSceneSlot` forbids `drawOne`, so `mergeLayersWithDefaults` fills the scene slot with `defaultDrawOne`, and `useSceneSlotLayers` builds page scene layers from that. With no `sampleLayers`, `useSceneColorAt` samples `documentLayersOf(overlay.layers.scene, ...)`, which are those page layers. An eyedropper (`colorAt` dep) therefore reads the color `defaultDrawOne` would paint, not the pixel the worker drew; for a node kind `defaultDrawOne` doesn't know, it reads background. The preview and departure ghosts (`usePreviewGhostLayer`, `useDepartureGhostLayer`, fed the same wired `sceneSlot` in useSceneCanvasLayers.ts) paint the same default drawing on the page. Expected: in worker mode `colorAt` reads the worker's pixels (or the docs say `sampleLayers` is required there), and the ghost matches the worker's drawing.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneColorAt.ts, packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx, packages/core/src/canvas/renderWorker/README.md
- size: design
- cause: page-side sampling assumes the page paints the scene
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
