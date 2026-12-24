## Chart-kind stage resizes without resizing the plot
- where: apps/site/demos/PlotKindsDemo.tsx:50 (PlotKindsDemo)
- scenario: Drag the Gantt stage's corner to enlarge it. The stage changes size while the plot canvas and chart layout stay at 640 × 400. The chart should fill and lay out against the resized stage.
- evidence: read
- severity: medium
- size: function
- cause: fixed PlotView dimensions inside a resizable stage
- confidence: sure

## XY chart stage resizes without resizing the plot
- where: apps/site/demos/PlotXyChartDemo.tsx:25 (PlotXyChartDemo)
- scenario: Drag the Sales stage's corner to enlarge it. PlotView still uses 640 × 400 for both its canvas and layout, leaving the added stage space unused. The chart should fill and lay out against the resized stage.
- evidence: read
- severity: medium
- size: function
- cause: fixed PlotView dimensions inside a resizable stage
- confidence: sure

## Undoing a canvas edit can discard a later data-panel edit
- where: apps/site/demos/PlotKindsDemo.tsx:54 (PlotKindsDemo)
- scenario: Move a Gantt task on the canvas, then change the chart title in the data panel. Undo on the plot. The data panel's update went through the data prop as an untracked replacement, so the next undo restores the earlier plot snapshot and can discard the title along with the task move. The two editing surfaces should share a history in which each edit is reversible independently.
- evidence: read
- severity: medium
- fix: packages/plot/src/PlotView.tsx, packages/plot/src/plotViewSync.ts
- size: design
- cause: panel edits bypass the plot scene's history
- confidence: likely

## Switching chart kinds clears the undo history for retained edits
- where: apps/site/demos/PlotKindsDemo.tsx:49 (PlotKindsDemo)
- scenario: Move a Gantt task, select Pie, then return to Gantt. The task stays at its edited position because the spec is cached, but undo can no longer restore its previous position. The keyed PlotView was unmounted and the new scene starts with the edited spec and an empty history.
- evidence: read
- severity: medium
- size: function
- cause: cached specs outlive the chart scenes that own their history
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

<!-- done: 4 findings, files read: 16 -->
