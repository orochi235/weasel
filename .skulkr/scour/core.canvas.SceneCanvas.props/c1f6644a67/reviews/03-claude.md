# Findings: core.canvas.SceneCanvas.part1_2

No defect found that I would defend to a fixer. Checked and cleared:

- `presetChromeRules` writes `never` into the object `mergeByKey` returns. That object is a fresh `out` (presetMerge.ts:45), so no preset's own `chromeRules` is changed.
- `createGestureSource.subscribe` subscribes to whatever dispatcher is there at call time. Both callers hold one dispatcher for their whole life (useCanvasDispatcher.ts:27, useViewDispatcher.ts:18), so it can't go stale.
- `copyToScreen`'s conjugation `S·m·S⁻¹` matches `viewToTransform`'s map (`panX = -view.x·scale.x`). The anchor dot (`worldToScreen`) and the outline (`toScreen`) use the same pan.
- When a scene slot is given as `undefined`, `mergeLayersWithDefaults` uses `paintBoundsFor(defaultDrawOne)`, which is `defaultPaintBounds`, the same as the default. A `handles` field set to `undefined` falls back to the default too.
- Refinement cycles in `resolveFeatures` end through `placed` and are reported by the `looped` check.

## Files read
packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts
packages/core/src/canvas/SceneCanvas/features.ts
packages/core/src/canvas/SceneCanvas/geometryProps.ts
packages/core/src/canvas/SceneCanvas/ingestionProps.ts
packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts
packages/core/src/canvas/SceneCanvas/longPressProps.ts
packages/core/src/canvas/SceneCanvas/mergeLayers.ts
packages/core/src/canvas/SceneCanvas/nodeTraits.ts
packages/core/src/canvas/SceneCanvas/pathEditHost.ts
packages/core/src/canvas/SceneCanvas/pointerProps.ts
packages/core/src/canvas/SceneCanvas/poseGeometry.ts

<!-- done: 0 findings, files read: 11 -->
