# Findings: core.canvas.SceneCanvas.part2_2

No defect I would defend to a fixer survived checking. Candidates I checked and set aside:

- `selectionOverlay` wrapped as `{ layer }` drops a custom entry's `after`/`before`: harmless, because `composeOrderedLayers` (`packages/core/src/canvas/layerOrder.ts:41`) ignores anchors on standard slot keys.
- `enteredGroupFrame` anchored `before: 'selectionOverlay'` when that slot is null: the standard slot's anchor point is still emitted, so the frame is placed correctly.
- Resize-handle hit radius and edge defaults are computed in `useSceneCanvasLayers` and again in `useChromeAffordances`: both use `targetSizesPx(targetScale, useTargetBasePx())` and `SceneCanvasInput` passes the resolved layout through, so the two agree.
- `presetChromeRules` mutated in `useChromeRules`: it returns a fresh object, so the mutation stays local.
- `workerInputs` alphaFor `undefined` after a gesture: `frameWriter.alphaChanges` treats an absent `alphaFor` as alpha 1, so no node stays hidden.
- Surface `affordanceAt` uses the surface camera's radii: declared views hit-test through their own `affordanceAt` (`packages/routing/src/interactions/dispatcher/underPointer.ts:15`).
- Defaults in the docs (0.1–8 zoom clamp, 10 000 ms worker timeout) match `zoomBounds.ts` and `workerHealth.ts`.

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
