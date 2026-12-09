## Gesture bounds count a pencil insert that the overlay layer declines to draw
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:56 (dispatcherInsertBounds)
- scenario: a pencil drag at pointerdown, or after its first sample (`extras.samples` empty or of length 1). `resolveOverlays` (interactions/actions/resolveOverlays.ts:138) drops a pencil preview with fewer than 2 samples, so nothing is drawn, but `dispatcherInsertBounds` keeps every pencil extent, zero-area included, and with no samples `insertPreviewExtent` falls back to the drag rect. A consumer sizing itself to `GestureSource.bounds()` grows to a box no preview shows. This contradicts the file header's promise that "the reported bounds and the drawn preview can't disagree"; the two paths apply different skip rules.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts, packages/core/src/interactions/actions/resolveOverlays.ts
- size: line
- cause: skip rule duplicated in two places and drifted
- confidence: sure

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
