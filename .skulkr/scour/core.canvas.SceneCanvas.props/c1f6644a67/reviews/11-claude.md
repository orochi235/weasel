# Findings: core.canvas.SceneCanvas.part1_2

No defects found that I would defend to a fixer. What I traced to reach that:

- `insertPreviewCommands.copyToScreen`: checked against `viewToTransform` (`panX = -view.x * scale.x`). The derived screen map `S·m·S⁻¹` has the right linear part (`b·sy/sx`, `c·sx/sy`) and translation `S·(m(v) − v)`.
- `insertPreviewCommands` box/ellipse outline reads `ov.bounds`. `resolveOverlays` already sets that to `insertPreviewExtent(ov).bounds`, `lands` fitting included, so it matches `dispatcherInsertBounds`.
- `resolveFeatures` ordering: traced includes-before-includer, refiner-before-refined through bundles (`namesFor`), and refiners met while already in progress. The only orderings it cannot satisfy are inherently contradictory. A cycle through `refines` is caught by the `looped` check.
- `mergeByKey` (`presetMerge.ts`) returns a fresh object, so `presetChromeRules` writing `never` into it does not mutate any preset's `chromeRules`.
- `withoutSelectRotate` filters `actionId: 'rotate'`, which is the only rotate binding id any preset uses (`editing/src/tools/select/selectionContributions.ts:141`).
- `createGestureSource.subscribe` subscribes to the dispatcher only once. Both callers (`useCanvasDispatcher`, `useViewDispatcher`) hold a dispatcher that never changes, so it is never stale.
- `dispatcherInsertBounds` reports a pencil preview with fewer than two samples as a point even though `resolveOverlays` paints nothing for it. The inline comment there says this is deliberate.
- `mergeLayersWithDefaults` handles slots that are absent, `null`, custom entries, or partial with `undefined` fields. `handles: false` passes through.
- `poseGeometry.containsInFrame`: checked the world, screen and `reach` tolerance paths, with frames that only rotate and with frames that stretch.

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
