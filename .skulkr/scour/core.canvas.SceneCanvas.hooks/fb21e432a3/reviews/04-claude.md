## Departing-node ghosts draw without the scene's registered node shapes, unlike preview ghosts
- where: packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts:93 (draw, inside useDepartureGhostLayer)
- scenario: a canvas with `poseTransition` exit whose node kinds paint through shapes registered on the scene (a preset's painters, installed by `usePresetShapes` into `nodeShapesOf(scene)`). The layer is handed the raw `merged.scene` slot (`useSceneCanvasLayers.ts:130`), whose `drawOne` is not wrapped by `withSceneShapes`; that wrap happens only in `sceneSlotWiring.ts:66` / `sceneViewRender.ts:166`. `usePreviewGhostLayer.ts:103` compensates with `sceneShapesCtx(sc, …)`; the departure layer builds `ctx` from `pixelScaleCtx` (+ `inherited`) only. So a removed node whose painter lives in the scene's shape registry is drawn during its exit glide without `ctx.shapes`, painting nothing or the fallback instead of its real shape, while the same node dragged draws correctly. Should pass `sceneShapesCtx(sc, ctx)` as the preview layer does.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts
- size: line
- cause: scene-shapes ctx applied in one ghost layer, not the other
- confidence: likely

## A view handle removes its successor when the same props object is re-added
- where: packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts:28 (useAddedViews, addView → remove)
- scenario: `const p = {id:'mini', …}; const h1 = api.addView(p); const h2 = api.addView(p); h1.remove();` → `owners.get('mini') === p` so the owner entry is deleted, and `list.filter(v => v !== p)` drops the live view; `h2.draw` then returns `[]` and the view is gone, though the doc comment promises a replaced handle "neither draws nor removes its successor". Ownership is keyed by props identity rather than by the handle, so a re-add with the same object cannot be told apart. Keying ownership on a per-call token would fix it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts
- size: function
- cause: ownership keyed by props identity, not per handle
- confidence: sure

## Files read
packages/core/src/canvas/SceneCanvas/toolRegistry.ts
packages/core/src/canvas/SceneCanvas/useActionTunings.ts
packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
packages/core/src/canvas/SceneCanvas/useBakedScene.ts
packages/core/src/canvas/SceneCanvas/useBestHit.ts
packages/core/src/canvas/SceneCanvas/useBuiltinTools.ts
packages/core/src/canvas/SceneCanvas/useCanvasCamera.ts
packages/core/src/canvas/SceneCanvas/useCanvasDispatcher.ts
packages/core/src/canvas/SceneCanvas/useCanvasSelection.ts
packages/core/src/canvas/SceneCanvas/useCanvasTools.ts
packages/core/src/canvas/SceneCanvas/useChromeAffordances.ts
packages/core/src/canvas/SceneCanvas/useContentBounds.ts
packages/core/src/canvas/SceneCanvas/useContributionRoles.ts
packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts
packages/core/src/canvas/SceneCanvas/useDispatcherOverlayLayer.ts
packages/core/src/canvas/SceneCanvas/useEdgePan.ts
packages/core/src/canvas/SceneCanvas/useHeldModifiers.ts
packages/core/src/canvas/SceneCanvas/useIgnoredProps.ts
packages/core/src/canvas/SceneCanvas/useMagnificationCheck.ts
packages/core/src/canvas/SceneCanvas/useNodeKinds.ts
packages/core/src/canvas/SceneCanvas/usePointPick.ts
packages/core/src/canvas/SceneCanvas/usePresetTraits.ts
packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts

<!-- done: 2 findings, files read: 24 -->
