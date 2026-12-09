## A preset that both includes and refines another registers its actions behind it, contradicting `refines`, with no error
- where: packages/core/src/canvas/SceneCanvas/features.ts:209 (resolveFeatures, `place`)
- scenario: `const A = { id: 'a', includes: [B], refines: ['b'], actions: [nudgeAnchors] }` with `B = { id: 'b', actions: [nudgeNodes] }`, `features={[A]}`. `place(A)` places its includes first (`place(B)` → B pushed), and when `place(B)` scans for refiners, A is already in `placed`, so `place(A)` returns early. Order is `[b, a]`: B's action is tried first for a shared gesture. Yet `refines('a','b')` is true, so `mergeByKey`/`oneOf` (layers, chrome rules, tools, selection) treat A as winning. One relation is answered two ways: in the action order B wins, in every merge A wins. The `refines` doc says "this one's register ahead of", and the `includes` doc says included presets go "ahead of its own place". The code silently takes the `includes` reading and does not throw as it does for a refines cycle. Expected: either A goes ahead of B (refines wins), or the conflict throws like the cycle check at line 216.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/features.ts
- size: function
- cause: includes-first placement overrides refines order; conflict undetected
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
