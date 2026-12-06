## An inline `tiles` prop rewires the scene slot every render, and the fresh tile source drops the damage of edits since the last frame
- where: packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts:48 (useSceneSlotLayers, `config` memo)
- scenario: `<SceneCanvas tiles={{ backdrop: {} }}>` (the form `props.ts` documents) passes a new object each render. The `config` memo is keyed on `tiles` by identity, so every render calls `wireSceneSlotToScene` again, which builds a new `createSceneTileSources` (`sceneSlotWiring.ts:85`), and `layers` rebuilds with it. The new reach tree's first `ensure` builds from the whole scene and reports no damage (`reachTree.ts:68`, `builds > 0` is false), and the old tree's queue is dropped with it. The tile host keeps the pyramid by layer id (`tileHost.ts:88`), so an edit to a node on the tiled layer that lands between the last frame and a re-render (a drag commit that also changes React state, e.g. selection) never marks its tiles stale: the old ink stays baked until something else dirties them. Expected: the wiring, or at least its tile sources, survives a re-render with equal `tiles`, as `useSceneCanvasLayers` already does for `snapReadoutStyle` by keying on values.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts, packages/core/src/canvas/sceneSlotWiring.ts
- size: function
- cause: memo keyed on prop object identity; tile source rebuilt with the wiring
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
