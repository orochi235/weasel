## The honk button is placed in world coordinates against `.stage`, ignoring the canvas's 1px border
- where: apps/site/demos/CompoundPathsDemo.tsx:254 (HonkButton)
- scenario: `.ckd-canvas` has `border: 1px solid` (apps/site/canvas-kit-demo.css:297), so world (0, 0) is drawn 1px right of and 1px below the corner of `.ckd-stage`/`.stage`. `honkBounds` returns world coordinates, and `HonkButton` uses them as CSS `left`/`top` inside `.stage`. The button therefore sits 1px up and left of where it should be over the goose. It should be offset by the canvas's client origin, or placed in the canvas's own box.
- evidence: read
- severity: low
- fix: apps/site/demos/CompoundPathsDemo.tsx
- size: line
- cause: world-to-CSS mapping skips the canvas border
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
