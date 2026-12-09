## Gesture bounds report a pencil insert the preview layer refuses to draw (fewer than two samples)
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:56 (dispatcherInsertBounds)
- scenario: a pencil drag at its pointerdown frame, or a press that never moves, publishes an `insertPreview` with 0 or 1 samples. `resolveOverlays` (packages/core/src/interactions/actions/resolveOverlays.ts:138) drops it (`geometry.kind === 'pencil' && geometry.samples.length < 2`), so nothing is painted, but `dispatcherInsertBounds` exempts every pencil from its zero-area skip and pushes a zero-size box at the press, plus one per copy. A consumer sizing itself to gesture bounds grows to take in a point nothing shows. The module header says the reported bounds and the drawn preview "can't disagree", yet the two paths answer "is this pencil drawn" differently.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts, packages/core/src/interactions/actions/resolveOverlays.ts
- size: line
- cause: drop rule duplicated in two places, and the copies disagree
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
