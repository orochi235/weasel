## A pool's drag preview uses the ordinary container colors
- where: apps/chart/src/StencilPanel.tsx:37 (GroupPanel)
- scenario: Enable the containers group and drag a swimlane pool under a theme with different container and lane header colors. The ghost draws with the container fill and stroke, while dropping inserts a pool styled with the lane header. The ghost should use the colors of the pool it previews.
- evidence: read
- severity: low
- fix: apps/chart/src/StencilPanel.tsx
- size: line
- cause: the preview groups pools and ordinary containers under one style
- confidence: sure

## Hiding a stencil group leaves its drawing tool active
- where: apps/chart/src/StencilPanel.tsx:60 (StencilPanel)
- scenario: Select a stencil in a visible group, then uncheck that group in More shapes. The active tool's button disappears but the canvas still inserts that stencil on the next press or drag because ChartWorkspace keeps all stencil tools installed. Hiding the active tool should return to a visible tool.
- evidence: read
- severity: medium
- fix: apps/chart/src/StencilPanel.tsx
- size: function
- cause: the group toggle updates document visibility without reconciling the active tool
- confidence: sure

## Auto layout can move a second page's shapes off their paper
- where: apps/chart/src/autoLayout.ts:12 (autoLayout)
- scenario: Start an Org chart, add a second page and put a separate small hierarchy on it. Arrange › Auto layout passes both hierarchies to one tree layout. The tree packs the roots together and anchors the entire graph at its original low corner, so the second hierarchy can be placed over the first page while still parented to the second. Each page's hierarchy should lay out on its own paper.
- evidence: read
- severity: medium
- fix: apps/chart/src/autoLayout.ts
- size: function
- cause: layout uses one world-space graph across page boundaries
- confidence: sure

## The fragment picker offers types it silently refuses to apply
- where: apps/chart/src/SequencePanel.tsx:101 (SequencePanel)
- scenario: Select an alt fragment with two sections and choose Loop from the Fragment picker. Loop is presented as available, but the handler returns without changing the selection or explaining the prerequisite. The picker should disable incompatible types while the selected fragment has multiple sections.
- evidence: read
- severity: low
- fix: apps/chart/src/SequencePanel.tsx
- size: function
- cause: the picker lists all tool options and checks edit compatibility only after selection
- confidence: sure

## Redoing a document replacement can leave its pages outside the view
- where: apps/chart/src/ChartWorkspace.tsx:105 (ChartWorkspace)
- scenario: Replace a multi-page chart with a one-page chart, undo the replacement, and go to a later page. Redo the replacement. The page strip remounts, but the moved camera persists and can still point at the old later page's position. Redo should fit the replacement's first page as New and Open do.
- evidence: read
- severity: medium
- fix: apps/chart/src/ChartWorkspace.tsx
- size: function
- cause: replacement history resets panel state while camera reset only runs in direct command callbacks
- confidence: sure

## Deleting a compiled plot mark lets it reappear on the next redraw
- where: apps/chart/src/ChartWorkspace.tsx:44 (ACTIONS)
- scenario: Select an individual bar within a plot group and press Delete. The scene node is removed with the plot's data unchanged. Resize, change the theme, or edit the plot data and the bar is compiled again. Delete should change the plot data where supported or refuse to delete a generated mark.
- evidence: read
- severity: medium
- fix: apps/chart/src/ChartWorkspace.tsx
- size: function
- cause: the delete override only handles sequence parts as generated nodes
- confidence: sure

## Formatting accepted by the text editor disappears from compiled labels
- where: apps/chart/src/ChartWorkspace.tsx:121 (ChartWorkspace)
- scenario: Double-click a sequence message label, select a word, and press Cmd or Ctrl+B. The editor accepts the formatting and can commit it to the generated text node. Changing the arrow then rebuilds the label from its plain string, losing the bold. If the wording is also changed, the text fold loses the formatting immediately. The editor should offer only formatting the underlying label can keep, or store that formatting in the model.
- evidence: read
- severity: medium
- fix: apps/chart/src/ChartWorkspace.tsx, packages/text-tools/src/editor/useSceneTextEdit.ts
- size: design
- cause: the generic rich-text editor writes styles to nodes whose models store plain labels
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

<!-- done: 7 findings, files read: 11 -->
