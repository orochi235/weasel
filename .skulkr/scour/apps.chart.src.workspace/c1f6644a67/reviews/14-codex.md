## Pool drag ghost uses the generic container style
- where: apps/chart/src/StencilPanel.tsx:37 (GroupPanel)
- scenario: Drag a pool stencil in a theme with different container and lane-header colors. Its ghost uses the container colors, but the inserted pool frame uses the lane-header colors supplied by StencilInsertPublisher and selected by containerBuild.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: all container roles share one preview style
- confidence: sure

## Removing a stencil group can leave its insertion tool active
- where: apps/chart/src/StencilPanel.tsx:60 (StencilPanel)
- scenario: Activate Pool (rows), hide its group with More shapes, then drag on the canvas. The group disappears but its tool stays registered and active, so the drag can still insert a pool with no active button visible in either palette.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: hiding a group leaves its active tool selected
- confidence: sure

## Auto layout lays out shapes from different pages together
- where: apps/chart/src/autoLayout.ts:12 (autoLayout)
- scenario: Create a Block chart, add a second page, and put ordinary block shapes on both pages. Auto layout passes every participant to one grid. It places the shapes in one row anchored to the combined graph, including shapes whose page parents remain on the second page. Those shapes can end up away from their own paper instead of being arranged within it.
- evidence: read
- severity: medium
- fix: apps/chart/src/useChartDiagram.tsx
- size: function
- cause: layout graph has no page boundaries
- confidence: sure

## Fragment picker offers types that it silently rejects
- where: apps/chart/src/SequencePanel.tsx:99 (SequencePanel)
- scenario: Select an Alt fragment, add a section, and choose Opt from the enabled Fragment options. The handler returns without changing either the selection or the tool default. The picker should identify unavailable types before accepting the choice or explain why the edit cannot apply.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: option availability ignores selected fragment section counts
- confidence: sure

## Sequence pickers silently skip selected parts from other sequences
- where: apps/chart/src/SequencePanel.tsx:62 (SequencePanel)
- scenario: Add two sequence pages, then select a message from each. The Arrow picker shows the first sequence's arrow rather than Mixed when the arrows differ, and changes only the first sequence. Reversing selection order changes which message the same picker edits. The panel should either cover the selected messages or make its single-sequence scope explicit.
- evidence: read
- severity: medium
- fix: none
- size: design
- cause: multi-selection is projected onto its first sequence
- confidence: sure

## Switching modes loses the chart's page and zoom
- where: apps/chart/src/App.tsx:39 (Modes)
- scenario: Navigate to page two and zoom in, switch to Pipeline to inspect something, then return to Chart. The document and selection survive, but ChartWorkspace remounts and useFittedView starts fitted to the first page. The selected object can now be offscreen.
- evidence: read
- severity: low
- fix: apps/chart/src/ChartWorkspace.tsx, apps/chart/src/pages/useFittedView.ts
- size: function
- cause: view state is owned by the unmounted workspace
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
