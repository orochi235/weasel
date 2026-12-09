## Gesture bounds report a pencil preview that the overlay layer declines to draw
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:53 (dispatcherInsertBounds)
- scenario: a pencil insert at pointerdown, or one sample in (`extras.samples.length < 2`). `resolveOverlays` (interactions/actions/resolveOverlays.ts:138) drops the overlay, because `geometry.kind === 'pencil' && samples.length < 2`, so nothing is painted. `dispatcherInsertBounds` only skips zero-area non-pencil extents, so it still pushes the drag-rect box, or the single sample's point, plus one box per copy. A consumer sizing itself to `GestureSource.bounds()` grows to hold a stroke that is not drawn. The module header promises the reported bounds and the drawn preview can't disagree. Both paths should apply one skip rule.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts, packages/core/src/interactions/actions/resolveOverlays.ts
- size: line
- cause: skip rule duplicated in two places, and the copies have drifted apart
- confidence: likely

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

<!-- done: 1 findings, files read: 11 -->
