# core.canvas.SceneCanvas.part1_3

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Defensive correctness and reliability, starting with ownership handoffs and cleanup.  
All 17 listed files matched their Git blobs at the frozen SHA.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 2 | 2 |

## SC-PART1-3-001 — A failed preset install leaves painters registered

**Path** `packages/core/src/canvas/SceneCanvas/presetTraits.ts:125`  
**Severity** Medium

**Behavior** If a preset installs several painters and a later painter conflicts with an existing registration, the canvas fails to mount and the earlier painters from that install remain active in the shared scene. Another canvas using the scene can then paint or pick with a painter left behind by the failed mount.

**Evidence** `usePresetShapes` registers painters inside `shapes.map` and returns its cleanup only after the whole map completes. `createNodeShapes.register` in `packages/core/src/canvas/nodeShapeRegistry.ts:120` throws when a different painter already holds the same ID in the scene registry. If that happens after an earlier registration succeeded, the effect exits before returning cleanup, leaving the earlier painter in the registry.

## SC-PART1-3-002 — Sheared copies miss clicks inside the screen-space pick tolerance

**Path** `packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:60`  
**Severity** Low

**Behavior** A click near a sheared copy can miss even when it is within the configured pixel tolerance of the visible edge.

**Evidence** `inCopy` maps the pointer into source coordinates and reduces the copy-to-screen transform to two axis lengths. That drops the angle between the transformed axes. For a source rectangle spanning `(0, 0)` to `(10, 10)`, a copy drawn with `x' = x + y`, `y' = y` at unit zoom has a left edge along `x' = y'`. The screen point `(0, 5)` is about 3.54 pixels from that edge. The query instead tests source point `(-5, 5)` with an x scale of `1`, measuring a 5-pixel distance and rejecting it with a 4-pixel tolerance.

## Files read

- `packages/core/src/canvas/SceneCanvas/presets/baseline.ts`
- `packages/core/src/canvas/SceneCanvas/presetBuild.ts`
- `packages/core/src/canvas/SceneCanvas/poseRegistrars.tsx`
- `packages/core/src/canvas/SceneCanvas/presets/index.ts`
- `packages/core/src/canvas/SceneCanvas/shapeGeneratorProperties.ts`
- `packages/core/src/canvas/SceneCanvas/props.ts`
- `packages/core/src/canvas/SceneCanvas/presets/view.ts`
- `packages/core/src/canvas/SceneCanvas/presets/viewTools.ts`
- `packages/core/src/canvas/SceneCanvas/presetTraits.ts`
- `packages/core/src/canvas/SceneCanvas/presetMerge.ts`
- `packages/core/src/canvas/SceneCanvas/presets/chrome.ts`
- `packages/core/src/canvas/SceneCanvas/sceneProps.ts`
- `packages/core/src/canvas/SceneCanvas/sceneViewBounds.ts`
- `packages/core/src/canvas/SceneCanvas/presets/toolDriven.ts`
- `packages/core/src/canvas/SceneCanvas/selectToolProps.ts`
- `packages/core/src/canvas/SceneCanvas/sampleProps.ts`
- `packages/core/src/canvas/SceneCanvas/scenePointQuery.ts`

<!-- done: 2 findings, files read: 17 -->
