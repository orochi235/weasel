## Gesture bounds report a pencil insert the preview layer does not draw (zero-area/sample filter duplicated and diverged)
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:54 (dispatcherInsertBounds)
- scenario: A pencil insert on its pointerdown frame has fewer than 2 samples. `resolveOverlays` (interactions/actions/resolveOverlays.ts:137-138) drops it (`geometry.kind === 'pencil' && geometry.samples.length < 2`), so nothing is painted. `dispatcherInsertBounds` keeps every pencil, though. With one sample it reports a point box. With no `samples` in `extras`, `insertPreviewExtent` falls back to the drag rect and reports that. A consumer sizing itself to gesture bounds (fit or auto-grow) then grows toward content that is not drawn and may never be. The module doc says "the reported bounds and the drawn preview can't disagree", and they do. The "is this preview real" decision is written twice: once here and once in resolveOverlays.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts, packages/core/src/interactions/actions/resolveOverlays.ts (share one predicate)
- size: function
- cause: duplicated visibility predicate, one copy missing the pencil sample-count rule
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
