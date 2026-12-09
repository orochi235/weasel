## `routing` doc says an empty list routes every hit as `'unknown'`, but preset routing entries still classify
- where: packages/core/src/canvas/SceneCanvas/props.ts:142 (SceneCanvasProps.routing doc)
- scenario: `<SceneCanvas routing={[]} features={[textToolsPreset, …]}>` → `presetRouting` (presetTraits.ts:69) calls `mergeNamedEntries` with `consumer = []`, which returns the presets' own entries followed by `[]`, so text nodes still route as `text`. The doc promises every hit routes as `'unknown'`; it should say an empty list leaves only the presets' entries (or the code should honor it).
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/props.ts
- size: line
- cause: doc ignores preset routing merged ahead of the prop
- confidence: sure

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
