## Pool drag previews use the generic container colors
- where: apps/chart/src/StencilPanel.tsx:37 (GroupPanel)
- scenario: Drag a BPMN pool from Shapes in a theme whose lane header differs from its container style. The ghost uses the container fill and stroke, then the dropped pool switches to the lane header style chosen by containerBuild through StencilInsertPublisher. The ghost should preview the pool's landing colors.
- evidence: read
- severity: low
- size: line
- cause: all container stencils share one ghost style
- confidence: sure

## Auto layout treats shapes on separate pages as a single layout
- where: apps/chart/src/autoLayout.ts:12 (autoLayout)
- scenario: In a Block chart, put an unconnected shape on page one and another on page two, then run Auto layout. The scene-wide source gives grid both shapes and grid packs them into neighboring cells anchored at the original minimum. For ordinary small shapes that places the second shape over page one, even though its scene parent remains on page two. Each page's content should be laid out within its own page frame.
- evidence: read
- severity: medium
- size: design
- cause: layout source has no page partition
- confidence: sure

## Auto layout remains enabled when the command has no work
- where: apps/chart/src/autoLayout.ts:19 (useAutoLayoutCommand)
- scenario: Create a blank Block chart or run Auto layout until the grid settles. Arrange still offers Auto layout as available, but running it writes nothing. The diagram package's layout action checks the actual planned writes before enabling its command.
- evidence: read
- severity: low
- size: function
- cause: enablement checks only the type's layout field
- confidence: sure

## Switching modes resets the chart's current page and zoom
- where: apps/chart/src/App.tsx:39 (Modes)
- scenario: Navigate to page two or zoom in, switch to Pipeline, and return to Chart. Modes keeps the scene but unmounts ChartWorkspace, so useFittedView recreates its page and moved-view state from null and fits page one. Returning to the chart should restore the user's working view.
- evidence: read
- severity: low
- fix: apps/chart/src/ChartWorkspace.tsx, apps/chart/src/pages/useFittedView.ts
- size: design
- cause: the current view lives below the mode switch
- confidence: sure

## Shapes on a visible neighboring page snap to the shown page's grid
- where: apps/chart/src/ChartWorkspace.tsx:112 (ChartWorkspace)
- scenario: Enable Show grid and Snap to grid, choose a spacing for which adjacent page origins differ by a nonmultiple, and zoom out until both pages are visible. Drag or drop on the page away from the view center. Only the shown page supplies a grid and its unbounded snap source still rounds points on the other page relative to the shown page's origin. The neighboring page's snap positions should correspond to its own grid.
- evidence: read
- severity: medium
- fix: apps/chart/src/useChartSnap.ts
- size: design
- cause: one page origin drives an unbounded snap source
- confidence: sure

## Redoing a document replacement skips the replacement view reset
- where: apps/chart/src/ChartWorkspace.tsx:105 (ChartWorkspace)
- scenario: Create a one-page chart from a multipage chart, undo New, navigate to a later page, then redo New. The replacement counter remounts panels, but the moved view stays over the old page's location because only the direct New, Open and Import callbacks reset it. The initial replacement and redo should both leave the new page in view.
- evidence: read
- severity: medium
- size: function
- cause: refit is tied to command callbacks instead of chart replacement
- confidence: sure

## Files read
apps/chart/src/App.tsx
apps/chart/src/ChartWorkspace.tsx
apps/chart/src/NewChartDialog.tsx
apps/chart/src/PlotDataSection.tsx
apps/chart/src/SequenceEdits.tsx
apps/chart/src/SequencePanel.tsx
apps/chart/src/StencilPanel.tsx
apps/chart/src/app.css
apps/chart/src/autoLayout.ts
apps/chart/src/chartCommands.ts
apps/chart/src/chartDocument.ts

<!-- done: 6 findings, files read: 11 -->
