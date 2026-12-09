# Findings: core.canvas.SceneCanvas.part1_3

No defects I would defend to a fixer. I checked the following and found them sound:
- `mergeByKey`'s winner choice and its conflict throws, including transitive refinement.
- The `contentKeyOf` keys, which keep strings apart from numbers through the `s` prefix and `identityKeyOf`.
- The `scenePointQuery` broad box and stroke outset. The index widens the box by `maxOutsetPx` in `scenePickIndex.ts`.
- The `inCopy` matrix direction.
- `sceneViewBounds` with no content. `unionAabb` skips null.
- `presetInsertFactories`, which is safe on own-keys.
- The claims in the `props.ts` docs about `corePresets.view`. `viewOn` is wired in `SceneCanvas.tsx`.
- The `routing` memo note, which matches `useNodeKinds`.

## Files read
packages/core/src/canvas/SceneCanvas/poseRegistrars.tsx
packages/core/src/canvas/SceneCanvas/presetBuild.ts
packages/core/src/canvas/SceneCanvas/presetMerge.ts
packages/core/src/canvas/SceneCanvas/presetTraits.ts
packages/core/src/canvas/SceneCanvas/presets/baseline.ts
packages/core/src/canvas/SceneCanvas/presets/chrome.ts
packages/core/src/canvas/SceneCanvas/presets/index.ts
packages/core/src/canvas/SceneCanvas/presets/toolDriven.ts
packages/core/src/canvas/SceneCanvas/presets/view.ts
packages/core/src/canvas/SceneCanvas/presets/viewTools.ts
packages/core/src/canvas/SceneCanvas/props.ts
packages/core/src/canvas/SceneCanvas/sampleProps.ts
packages/core/src/canvas/SceneCanvas/scenePointQuery.ts
packages/core/src/canvas/SceneCanvas/sceneProps.ts
packages/core/src/canvas/SceneCanvas/sceneViewBounds.ts
packages/core/src/canvas/SceneCanvas/selectToolProps.ts
packages/core/src/canvas/SceneCanvas/shapeGeneratorProperties.ts

<!-- done: 0 findings, files read: 17 -->
