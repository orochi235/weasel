# Findings: core.canvas.SceneCanvas.part1_1

No defect found that I would defend to a fixer. Candidates checked and dropped:

- `inferredNodeProperties` gives `group` a Fill/Stroke section: groups carry an inherited `data.fill` (`lodBox.ts`, `SelectionPanel.inherit.test.tsx`), so it is intended.
- `booleanGroupRouting` shadowed by `groupNodeRouting`: boolean groups are `kind: 'mark'` (`booleanGroupFields`), so no shadowing happens.
- `trimEdgeLeaf`'s `is: null` on an absent value: `same()` treats `null` as `== null`, so an absent trim enables the slider.
- `transformEncoding`: `poseLinearOf` reads `.transform` and treats identity as `null`, which is consistent.
- `PresetComponents` duplicate keys: `resolveFeatures` dedupes `components` through a `Set`.
- `describePresets` package filing: ruled in `docs/unruled.md` (2026-11-28).
- `useEdgePan` / snap source arrays rebuilt every render: both are read through latest refs, not effect deps.
- `canvasPassThrough` forwards `tiles` / `yoke` to `<Canvas>`: no consumer of those props was found there, so this is harmless.

## Files read
packages/core/src/canvas/SceneCanvas/ActionsProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/CanvasKitProviders.tsx
packages/core/src/canvas/SceneCanvas/DepRegistryProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/DevHuds.tsx
packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/PresetComponents.tsx
packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx
packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx
packages/core/src/canvas/SceneCanvas/actionProps.ts
packages/core/src/canvas/SceneCanvas/brushOverlay.ts
packages/core/src/canvas/SceneCanvas/builtinToolSets.ts
packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts
packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts
packages/core/src/canvas/SceneCanvas/coordTrace.ts
packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
packages/core/src/canvas/SceneCanvas/defaultNodeRouting.ts
packages/core/src/canvas/SceneCanvas/describePresets.ts

<!-- done: 0 findings, files read: 17 -->
