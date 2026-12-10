## CurvatureCombLabDemo rebuilds its feature list on every comb slider tick, though the comb preset reads its options each frame
- where: apps/site/demos/CurvatureCombLabDemo.tsx:36 (CombTrial)
- scenario: dragging "Comb scale" or "Teeth per segment" changes `scale`/`teeth` → the `features` memo makes a new array with a new `createCurvatureCombPreset(...)` (new `showCombAction` registration, new `pathEdit` comb extension) on every step. `createCurvatureCombPreset` takes a thunk documented as "read every frame" (packages/path-tools/src/featurePresets.ts:123-126), so the preset should be built once with a thunk reading the latest config (`useLatest`), keeping the features stable; as written, each tick tears down and re-registers the canvas's feature contributions, and the demo teaches consumers to rebuild presets for a value change the API already handles.
- evidence: read
- severity: low
- fix: apps/site/demos/CurvatureCombLabDemo.tsx
- size: function
- cause: config captured by value in memo deps instead of read through the thunk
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
