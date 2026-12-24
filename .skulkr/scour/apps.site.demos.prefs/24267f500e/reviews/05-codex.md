## Chart-kind switcher leaves the plot at its original size when the stage is resized
- where: apps/site/demos/PlotKindsDemo.tsx:50 (PlotKindsDemo)
- scenario: Open Gantt and drag the stage's right or bottom resize handle. The stage changes size while PlotView still lays out and draws the chart at 640 × 400. The chart should follow the resized stage.
- evidence: read
- severity: medium
- fix: apps/site/demos/PlotKindsDemo.tsx
- size: function
- cause: fixed plot dimensions inside a resizable stage
- confidence: sure

## Sales chart leaves the plot at its original size when the stage is resized
- where: apps/site/demos/PlotXyChartDemo.tsx:25 (PlotXyChartDemo)
- scenario: Drag the stage's corner handle. The stage changes size while the bar and line chart still uses its original 640 × 400 canvas and layout. Both should follow the resized stage.
- evidence: read
- severity: medium
- fix: apps/site/demos/PlotXyChartDemo.tsx
- size: function
- cause: fixed plot dimensions inside a resizable stage
- confidence: sure

## Quadtree subdivisions ignore rectangle rotation
- where: apps/site/demos/QuadtreeDemo.tsx:65 (createQuadtreeLayer)
- scenario: Move rectangle e 30 px right so it clears the root's lower-left cell. Move rectangle a 45 px down and rotate it 90 degrees about its center. Its drawn bounds now reach y=190, overlapping that cell along with rectangle d. The demo uses its unrotated box ending at y=175, so the cell stays unsplit even though it overlaps two live bounds.
- evidence: read
- severity: medium
- fix: apps/site/demos/QuadtreeDemo.tsx
- size: line
- cause: oriented bounds flattened without transforming their corners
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
