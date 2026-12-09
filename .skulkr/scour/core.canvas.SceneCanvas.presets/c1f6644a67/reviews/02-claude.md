## A preset that gives one tool id both in `tools` and from its `build` throws a conflict naming itself twice
- where: packages/core/src/canvas/SceneCanvas/presetBuild.ts:120 (usePresetBuilds)
- scenario: a preset declares `tools: [myTool]` and a `build` whose `tools` returns a fresh `{ myTool: ... }` (for example, the built version reading `ctx.toolOptions`). `usePresetBuilds` passes both pools to `mergeByKey` under the same preset id. The values differ by identity, and `refines(p, p)` is false (cycles are rejected in features.ts), so the merge throws `presets "x" and "x" both give tool "myTool", and neither refines the other`. One preset can't conflict with itself: its build's tool should win, or the error should say the preset gives the id twice.
- evidence: read (presetBuild.ts usePresetBuilds, features.ts presetOwnToolPools, presetMerge.ts mergeByKey)
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/presetMerge.ts
- size: line
- cause: same-preset pair not exempted from conflict check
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
