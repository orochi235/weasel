# Findings: core.canvas.SceneCanvas.part1_2

No defect I would defend to a fixer turned up in the listed files. Things traced and found sound:

- `insertPreviewCommands.copyToScreen` matches `S·m·S⁻¹` for `viewToTransform`'s `panX = −x·sx`; overlays arrive already fitted through `insertPreviewExtent` (`resolveOverlays.ts:134`), so the drawn preview and `dispatcherInsertBounds` agree.
- `resolveFeatures` ordering, cycle check and `mergeByKey`; `presetChromeRules` mutates a fresh object from `mergeByKey`, not a preset's own `chromeRules`.
- `mergeLayersWithDefaults`: `handles: false` survives, and `paintBoundsFor` keeps `defaultPaintBounds` when `scene` is given as `undefined`.
- `createGestureSource.subscribe` binds to the dispatcher at subscribe time, but both callers (`useCanvasDispatcher`, `useViewDispatcher`) hold one stable dispatcher.
- `poseContainsRotated` / `containsInFrame` slop handling across rotated, stretched and unframed poses.
- Doc references in the prop files (`useEnteredGroup`, `createModeTriggersContribution`, `gestures.longPressMs`, `readIdsSync`, the `edit` / `ingest` presets, `onPasteOmitted`) all resolve.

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
