## Gesture bounds report a pencil insert the overlay layer refuses to draw (filter answered in two places)
- where: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:55 (dispatcherInsertBounds)
- scenario: a pencil drag whose `extras.samples` has 0 or 1 entries (the press frame, or a tool publishing samples late). `resolveOverlays` (interactions/actions/resolveOverlays.ts:138) drops it (`geometry.samples.length < 2`), so nothing is painted, but `dispatcherInsertBounds` only applies the zero-area test and pushes the bounds: with one sample a point, with zero samples the whole drag rect (`extentOf` falls back to `box`). A consumer sizing to gesture bounds (`fit` to content, auto-grow) grows to a preview that is not on screen. The file header promises "the reported bounds and the drawn preview can't disagree"; the two copies of the skip rule have drifted.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts, packages/core/src/interactions/actions/resolveOverlays.ts
- size: function
- cause: duplicated "is this preview drawable" predicate
- confidence: sure

## A refinement contradicted through `includes` is silently violated instead of throwing
- where: packages/core/src/canvas/SceneCanvas/features.ts:233 (resolveFeatures, `place`)
- scenario: presets S `{ refines: ['R'], includes: [P] }`, R `{ refines: ['P'] }`, P. place(R) → place(S) (refines R) → place(P) (S's include) → R refines P, but `place(R)` returns since R is in progress → order P, S, R. R's actions register after P's although R refines P; the cycle check only follows `refines` edges (S→R→P), so it finds no loop and throws nothing. The constraints (P before S, S before R, R before P) are unsatisfiable and should be reported like a refine cycle.
- evidence: read (traced by hand)
- severity: low
- size: function
- cause: cycle check ignores include edges; in-progress refiner skipped silently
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

<!-- done: 2 findings, files read: 11 -->
