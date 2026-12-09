# Findings: core.canvas.SceneCanvas.part1_3

No defects I would defend to a fixer. What I checked and ruled out:

- `presetMerge.ts` `mergeByKey`: the `find(...)!` would come back undefined only if two presets refined each other. `features.ts:273` already throws on a `refines` cycle, so this can't happen.
- `presetBuild.ts` `contentKeyOf`: strings get an `s` prefix and other primitives get `identityKeyOf`'s `type:value` form, so no two distinct values share a key. A value that contains itself falls back to identity, so a cycle can't hang it.
- `scenePointQuery.ts` `inCopy`: `m` maps world into the copy's source frame (`pickWalk.ts:161`), and `invert(m)` carries source axes back to world for the scale. The two matrices are used consistently.
- `props.ts` docs: `corePresets.view` and `corePresets.viewTools` resolve through `import-shims/presets.ts`. `namedFeatures` is exported from editing. The wheel and zoom keys are gated on `enabled.has('view')`.
- `shapeGeneratorProperties.ts`: a fractional side or point count typed into a `WHOLE` field is rounded and clamped by `clampShapeGenerator` in `regenerateShape`.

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
