## Chart kinds canvas ignores its stage resize handles
- where: apps/site/demos/PlotKindsDemo.tsx:50 (PlotKindsDemo)
- scenario: Drag the right or bottom stage handle after Gantt loads → the stage and handles move while the chart and its canvas stay 640 × 400. The chart should fit the resized stage.
- evidence: read
- severity: medium
- fix: apps/site/demos/DemoStage.tsx
- size: function
- cause: fixed PlotView dimensions despite a resizable stage
- confidence: sure

## XY chart canvas ignores its stage resize handles
- where: apps/site/demos/PlotXyChartDemo.tsx:25 (PlotXyChartDemo)
- scenario: Drag the corner resize handle → the stage changes size while the chart and its canvas stay 640 × 400. The chart should fit the resized stage.
- evidence: read
- severity: medium
- fix: apps/site/demos/DemoStage.tsx
- size: function
- cause: fixed PlotView dimensions despite a resizable stage
- confidence: sure

## Quadtree subdivisions ignore rotated rectangles' expanded bounds
- where: apps/site/demos/QuadtreeDemo.tsx:65 (createQuadtreeLayer)
- scenario: Move the gold square entirely into the top-left quadrant, then place the green rectangle with its right edge just left of x=240 and rotate it 45 degrees. The rotated green rectangle reaches into the top-right quadrant containing the purple rectangle, but that quadrant still counts only the purple rectangle and fails to split.
- evidence: read
- severity: medium
- size: function
- cause: the overlap test drops the turn carried by getEffectiveBounds
- confidence: sure

## Files read

apps/site/demos/PlotKindsDemo.tsx
apps/site/demos/PlotXyChartDemo.tsx
apps/site/demos/PoiseLabDemo.tsx
apps/site/demos/PoseBlendDemo.tsx
apps/site/demos/PrefConditionDiagramDemo.module.css
apps/site/demos/PrefConditionDiagramDemo.tsx
apps/site/demos/PrefsDemo.module.css
apps/site/demos/PrefsDemo.tsx
apps/site/demos/PrefsEditorDemo.module.css
apps/site/demos/PrefsEditorDemo.tsx
apps/site/demos/PrefsSchemaDemo.module.css
apps/site/demos/PrefsSchemaDemo.tsx
apps/site/demos/PresentationDemo.css
apps/site/demos/PresentationDemo.tsx
apps/site/demos/QuadtreeDemo.tsx
apps/site/demos/QuantityDemo.module.css

<!-- done: 3 findings, files read: 16 -->
