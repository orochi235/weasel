## Resizing the chart-kind stage leaves the chart at 640 × 400

- where: apps/site/demos/PlotKindsDemo.tsx:50 (PlotKindsDemo)
- scenario: Open Gantt and drag the right or bottom stage handle. The handle moves while the chart and its plotting area keep their original dimensions. The canvas should follow the resized stage.
- evidence: read
- severity: medium
- fix: apps/site/demos/PlotKindsDemo.tsx
- size: function
- cause: fixed PlotView dimensions inside a resizable DemoStage
- confidence: sure

## Resizing the Sales chart stage leaves the chart at 640 × 400

- where: apps/site/demos/PlotXyChartDemo.tsx:25 (PlotXyChartDemo)
- scenario: Drag the Sales chart's corner handle. The stage changes size while PlotView still sizes both the canvas and chart layout from the same fixed dimensions. The chart should fill the resized stage.
- evidence: read
- severity: medium
- fix: apps/site/demos/PlotXyChartDemo.tsx
- size: function
- cause: fixed PlotView dimensions inside a resizable DemoStage
- confidence: sure

## Switching chart kinds discards the undo history for retained edits

- where: apps/site/demos/PlotKindsDemo.tsx:48 (PlotKindsDemo)
- scenario: Drag the end of a Gantt task, open Pie, and return to Gantt. The edited task is still shown from the cached data, but undo in the Gantt canvas can no longer restore its previous duration. Each chart should retain the history of the edits that survive a tab switch.
- evidence: read
- severity: medium
- fix: apps/site/demos/PlotKindsDemo.tsx
- size: design
- cause: the kind key remounts the scene while the parent caches only chart data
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
