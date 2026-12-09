# Findings: core.canvas.SceneCanvas.part1_3

## A preset that offers a tool id from its `build` and lists a different tool of that id in its own `tools` throws against itself
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:131 (usePresetBuilds), packages/core/src/canvas/SceneCanvas/presetMerge.ts:37 (mergeByKey)
- scenario: preset `p` has `build` returning `{ tools: { lasso: A } }` and `tools: [B]` with `B.id === 'lasso'`, `A !== B`. `usePresetBuilds` feeds both pools to `mergeByKey` under the same `preset: 'p'`; `refines('p', 'p')` is false (cycles are rejected in features.ts), so it throws `presets "p" and "p" both give tool "lasso", and neither refines the other`. The docstring says a preset's own tools "are weighed with the offered ones, so `tools` holds the winner of each id either gives", but there is no winner rule for one preset against itself, and the error message asks the author to make a preset refine itself.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/presetMerge.ts
- size: line
- cause: same-preset givers not settled (no self-precedence rule)
- confidence: likely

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

<!-- done: 1 findings, files read: 17 -->
