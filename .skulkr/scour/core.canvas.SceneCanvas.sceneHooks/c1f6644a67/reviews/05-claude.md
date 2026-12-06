## An inline `<SceneCanvas tiles>` literal rebuilds every scene layer on every render
- where: packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts:45 (useSceneSlotLayers)
- scenario: a consumer writes `tiles={{ background: { … } }}` inline, as React props usually are. `tiles` is a fresh object each render, so the `config` memo (keyed on `tiles` identity) rebuilds the wired slot. That rebuilds `layers`: `buildSceneLayers` makes new `RenderLayer` objects with new `layer.tiles` (buildSceneLayer.ts:291-299). Any render of the canvas (a selection change, a hover-driven state update) then throws away the scene layers and the tile pyramids hung on them, so tiled layers re-bake rather than drawing from tiles they already hold. The neighboring `snapReadoutStyle` was keyed on its values for exactly this reason (useSceneCanvasLayers.ts:146); `tiles` should be keyed the same way (by value), or the merge memoized on a stable key.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts
- size: function
- cause: memo keyed on prop object identity
- confidence: likely

## `geometry.boundsOf` override skips the parallax plane and the asking view, while `boundsOfPose` maps through it
- where: packages/core/src/canvas/SceneCanvas/useScenePickers.ts:254 (wiredBoundsOf)
- scenario: a canvas with a parallax layer passes `geometry.boundsOf`. At rest, `boundsOf(id, view)` returns `boundsOfProp(id)` as-is: no `rectFromPlane`, and the `view` argument is dropped. So the selection chrome and the affordance hit-test box a plane node where its world box is, not where its plane draws it. Picking still finds the node through its plane (the walk takes `camera`). During a drag, the chrome boxes the preview through `wiredBoundsOfPose`, which ignores the override and does map through the plane. So the chrome jumps between the drawn position mid-drag and the unprojected one at rest. Fix: apply `wiredPlaneOfNode(id, view)` to the override's box, as the default path does.
- evidence: read
- severity: low
- size: line
- cause: override path bypasses plane projection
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
