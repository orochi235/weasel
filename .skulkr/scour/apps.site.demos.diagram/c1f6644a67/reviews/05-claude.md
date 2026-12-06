# Findings: apps.site.demos.part1_2

## useWeaselMarkTexture leaves the Ripple panel blank if the image finishes loading between render and effect
- where: apps/site/demos/CustomShaderDemo.tsx:60 (useWeaselMarkTexture)
- scenario: The hook seeds its state from `markTexture` during render, which reads `null` while the shared load is in flight. If the image's `onload` runs after that render but before the passive effect (React runs passive effects in a later task, so an image load task can land in between), `markTexture` is set by the time the effect runs. The effect then returns early on `if (markTexture) return;` without calling `setTex`. `tex` stays `null` for the life of the mount, so `disabled={!tex}` keeps the Ripple panel drawing nothing. The early-return branch should call `setTex(markTexture)`.
- evidence: read
- severity: low
- size: line
- cause: early return skips syncing state that changed after render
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

<!-- done: 1 findings, files read: 27 -->
