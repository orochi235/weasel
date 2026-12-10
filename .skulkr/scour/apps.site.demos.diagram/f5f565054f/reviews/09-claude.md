## The comb lab rebuilds its curvature-comb feature preset on every scale or teeth change, though the preset reads its options through a thunk
- where: apps/site/demos/CurvatureCombLabDemo.tsx:35 (CombTrial)
- scenario: drag the "Comb scale" or "Teeth per segment" slider → `features` is a new array holding a new `createCurvatureCombPreset(...)` result (new `actions`, new `pathEdit` extension) on every step, so the canvas swaps out its feature set, path-edit extension and comb action on each tick, where the thunk passed to `createCurvatureCombPreset` (packages/path-tools/src/featurePresets.ts:126) exists so that option changes reach a preset made once; it should be made once, with the thunk reading the latest `scale` and `teeth` (e.g. `useLatest`)
- evidence: read
- severity: low
- fix: apps/site/demos/CurvatureCombLabDemo.tsx
- size: function
- cause: option values captured in useMemo deps instead of read through the thunk
- confidence: likely

## Files read
apps/site/demos/ClockDemo.module.css
apps/site/demos/ClockDemo.tsx
apps/site/demos/ClothWarpLabDemo.tsx
apps/site/demos/ColorMatrixDemo.module.css
apps/site/demos/ColorMatrixDemo.tsx
apps/site/demos/CompoundPathsDemo.module.css
apps/site/demos/CompoundPathsDemo.tsx
apps/site/demos/ContextMenuDemo.tsx
apps/site/demos/CursorDemo.module.css
apps/site/demos/CursorDemo.tsx
apps/site/demos/CurvatureCombLabDemo.tsx
apps/site/demos/CurveLabDemo.tsx
apps/site/demos/CustomShaderDemo.module.css
apps/site/demos/CustomShaderDemo.tsx
apps/site/demos/D3SortableDemo.tsx
apps/site/demos/DebugOverlayDemo.tsx
apps/site/demos/DemoStage.tsx
apps/site/demos/DevtoolsDemo.module.css
apps/site/demos/DevtoolsDemo.tsx
apps/site/demos/DiagramClustersDemo.tsx
apps/site/demos/DiagramDataDemo.tsx
apps/site/demos/DiagramDrawOnDemo.tsx
apps/site/demos/DiagramDropDemo.module.css
apps/site/demos/DiagramDropDemo.tsx
apps/site/demos/DiagramEdgesDemo.tsx
apps/site/demos/DiagramElkDemo.tsx
apps/site/demos/DiagramLayoutDemo.tsx
apps/site/demos/DiagramLiveDemo.tsx

<!-- done: 1 findings, files read: 28 -->
