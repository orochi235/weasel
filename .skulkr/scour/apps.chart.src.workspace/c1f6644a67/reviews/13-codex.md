## Auto layout combines diagrams from separate pages
- where: apps/chart/src/autoLayout.ts:12 (autoLayout)
- scenario: Create a Mind Map and add a second page from the Mind Map template. Arrange → Auto layout reads both maps as one radial forest. Radial aligns the roots on one vertical axis and stacks their trees, ignoring the distance between the pages. Shapes from the later page move out of their paper's bounds while retaining their page parent.
- evidence: read
- severity: medium
- fix: apps/chart/src/useChartDiagram.tsx
- size: design
- cause: layout applies world coordinates without page grouping or placement
- confidence: sure

## Fragment picker silently rejects options it offers
- where: apps/chart/src/SequencePanel.tsx:102 (SequencePanel)
- scenario: Select an alt fragment, use Add section, then choose loop in the Fragment picker. Loop is offered as a regular selectable option, but the handler returns without changing the fragment or the insertion option and gives no reason. The picker should disable incompatible options or explain why they are unavailable.
- evidence: read
- severity: low
- size: function
- cause: compatibility check only runs after selection
- confidence: sure

## The pool drag preview uses the container style instead of the pool header style
- where: apps/chart/src/StencilPanel.tsx:38 (GroupPanel)
- scenario: Set different colors for containers and lane headers, then drag a pool from Shapes. The preview uses theme.container for the pool, but the insert publisher passes theme.lane and containerBuild uses its header style for the pool frame. The outline and fill change when the pool lands.
- evidence: read
- severity: low
- size: line
- cause: one style for all container stencils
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

<!-- done: 3 findings, files read: 11 -->
