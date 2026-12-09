## Reported gesture bounds and the painted insert preview use different rules for when a pencil insert counts
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:54 (dispatcherInsertBounds)
- scenario: a pencil insert whose `extras.samples` holds one sample (the first frame after pointerdown). `resolveOverlays` (interactions/actions/resolveOverlays.ts:138) drops it because `samples.length < 2`, so nothing is painted. `dispatcherInsertBounds` only checks for zero area with a pencil exemption, so it still reports a zero-size box at that sample, and with zero samples it reports the drag rect. A consumer sizing itself to the gesture then grows to cover a preview that is not drawn. The file header says the two "can't disagree", but each one decides "is there a preview to count" its own way.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts, packages/core/src/interactions/actions/resolveOverlays.ts
- size: function
- cause: same decision made in two places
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
