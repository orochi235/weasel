# Findings: core.canvas.SceneCanvas.part2_1

No defect I would defend to a fixer turned up. Candidates checked and dropped:

- `useDepartureGhostLayer` passes no `sceneShapesCtx` where `usePreviewGhostLayer` does. Dropped: the scene slot's `drawOne` is already wrapped in `withSceneShapes` (`sceneSlotWiring.ts:66`).
- `useBuiltinTools` builds a new registry object on every render. Dropped: `useTools` keys on content (`useStableSources`).
- `useCanvasSelection` calls `readOnlySelection(base)` on every render. Dropped: `readOnlySelection` caches by api.
- `useActionsPropResolver`'s `isFull` needs `entry.id`. Dropped: the warning asks for `{id, label, invoker}`, so this is by design.
- `useEdgePan` scroll direction and the dispatcher overlay's marquee scale. Dropped: `View` has no rotation, and the signs match `viewToTransform`.
- `useNodeKinds`' `routing === undefined` fallback. Dropped: `presetRouting` already defaults to `inferredNodeRouting`, so the fallback is dead code rather than wrong.

## Files read
packages/core/src/canvas/SceneCanvas/toolProps.ts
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
packages/core/src/canvas/SceneCanvas/usePresetTraits.ts
packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts

<!-- done: 0 findings, files read: 24 -->
