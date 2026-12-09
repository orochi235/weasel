# Findings: core.core.scene.part3_1

## loadState localizes a version 1–2 save with `opts.composition` but checks and folds it under the scene's own composition
- where: packages/core/src/core/scene/scene.ts:225 (loadState)
- scenario: a scene built with no `composition` (so it folds with `RIGID_POSE_COMPOSITION`) gets `scene.loadState(v2json, { composition: other })`. `specsFromSerialized` gets `{ composition: scene.composition, ...opts }`, so `other` replaces the scene's composition and the world poses are made local in `other`'s frames. `foldable` is then handed `options.composition` (the construction option, undefined here), and the live scene composes those local poses back with the rigid fold. A node that has a parent reads back at a different world position from the one saved. The reverse case also happens: a scene built with composition C is loaded with `opts.composition = rigid`. The save should be made local under the composition the scene will fold it with: drop `composition` from what `opts` can override, or refuse an `opts.composition` that differs from `scene.composition`.
- evidence: read (serialization.ts:157 localizes with `opts.composition`; scene.ts:209 fixes `scene.composition` at build)
- severity: low
- fix: packages/core/src/core/scene/scene.ts
- size: line
- cause: option spread overrides the scene's composition
- confidence: likely

## foldable checks a node's immediate parent, but the rigid fold skips an envelope parent and reads the grandparent
- where: packages/core/src/core/scene/rigidFoldable.ts:22 (foldable)
- scenario: a save with no `composition` holds a group whose `dependsOn: 'children'` and `derivePose` make it an envelope. `definesFrame` is false for an envelope (effectivePose.ts:370), so the fold passes over it. The group has rect children, and it sits inside a container whose pose is not a rect. `foldable` checks the child's own pose and the envelope's pose, finds both are rects, and accepts the save. The fold then composes the child against the grandparent's non-rect pose, and the child reads back with `NaN` instead of `loadScene` throwing its "pass the composition" error. The check should walk up past envelopes to the frame the fold actually reads.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/rigidFoldable.ts
- size: function
- cause: check ignores envelope pass-through
- confidence: likely

## Files read
packages/core/src/core/scene/renderOrder.ts
packages/core/src/core/scene/renderRank.ts
packages/core/src/core/scene/rigidFoldable.ts
packages/core/src/core/scene/sameValue.ts
packages/core/src/core/scene/scene.ts
packages/core/src/core/scene/sceneChanges.ts
packages/core/src/core/scene/sceneEdits.ts
packages/core/src/core/scene/sceneJournals.ts
packages/core/src/core/scene/sceneMutators.ts
packages/core/src/core/scene/scenePoseAdapter.ts
packages/core/src/core/scene/sceneRecording.ts
packages/core/src/core/scene/sceneRegistry.ts
packages/core/src/core/scene/sceneReplay.ts

<!-- done: 2 findings, files read: 13 -->
