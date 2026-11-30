## A `geometry.boundsOf` override skips the plane mapping, so chrome on a parallax-layer node boxes the wrong place
- where: packages/core/src/canvas/SceneCanvas/useScenePickers.ts:250 (wiredBoundsOf)
- scenario: a canvas passes `geometry.boundsOf` and has a node on a parallax layer (a `planes` layer whose plane is not the camera's). `wiredBoundsOf` returns `boundsOfProp(id)` raw and ignores `view`, while the default path (`wiredBoundsOfPose`) runs the box through `wiredPlaneOfNode` / `rectFromPlane`. The selection overlay and affordance hit-test then box the node at its unprojected world rect, away from where its plane draws it, and a declared view's `boundsOf(id, view)` gets the surface's answer. Should apply the same plane mapping to the override's rect (and the override's contract says nothing either way).
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useScenePickers.ts
- size: line
- cause: override branch returns before the plane step
- confidence: likely

## The pixel-pick path re-gates hits with a bare pick source, so the canvas's `alphaFor` is not applied to pixel hits
- where: packages/core/src/canvas/SceneCanvas/useScenePickers.ts:347 (reachableHits)
- scenario: `geometry.picking: 'pixels'` on WebGL with an `alphaFor` that fades a node to 0. The shape walk drops it (`passesPickGates` with `alphaOf`), but the pixel path filters through `scenePickSource(scene)` with no `alphaOf` / `layerIsPainted`, so if the id frame still carries ids for alpha-0 nodes (id painting does not read paint alpha), the faded node stays clickable under pixel picking only. Two answers to "can an invisible node be hit". Should pass the hook's `alphaOf` / `layerIsPainted` to the source `reachableHits` builds.
- evidence: read (did not confirm whether id frames skip alpha-0 nodes)
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useScenePickers.ts
- size: line
- cause: gate source built without the view gates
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
