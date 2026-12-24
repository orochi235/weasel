## Hiding a stencil group leaves its insertion tool active
- where: apps/chart/src/StencilPanel.tsx:60 (StencilPanel)
- scenario: Activate a stencil, then uncheck its group in More shapes. The toggle removes the group from the document's displayed groups, but the tools registry still contains every stencil and the current tool is untouched. A subsequent canvas drag can still insert the now-hidden stencil, with no selected button visible. Hiding the active tool's group should return the canvas to a visible tool.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group visibility changes independently of active tool
- confidence: sure

## The Fragment picker offers choices it silently rejects
- where: apps/chart/src/SequencePanel.tsx:101 (SequencePanel)
- scenario: Select an alt fragment with two sections and choose a single-section type such as loop. The choice is enabled, but the handler returns before updating either the selection or the insertion option, and the picker provides no reason. The incompatible choices should be disabled while preserving the existing sections.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compatibility checked only after choosing
- confidence: sure

## One Delete command can require several undos
- where: apps/chart/src/ChartWorkspace.tsx:44 (ACTIONS)
- scenario: Select a sequence message and an ordinary flowchart shape together and press Delete. The installed action calls commitSequence in its own batch, then calls the ordinary delete commit separately. One Undo restores only the ordinary shape. Deleting parts from two sequences also creates separate entries. One Undo should restore the entire selection's deletion, as with ordinary multi-selection Delete.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/select.ts
- size: function
- cause: separate batches for one command
- confidence: sure

## Auto layout can put second-page shapes outside their owning page
- where: apps/chart/src/autoLayout.ts:12 (autoLayout)
- scenario: In a chart using the grid layout, place a shape on each of two pages and run Arrange › Auto layout. The command sends all participants through one compact grid. The layout anchors the grid near the original graph's low corner, then rebases each new world pose under the shape's existing parent. A small second-page shape can land beside the first-page shape while still belonging to the second page, so its page and plotted position disagree.
- evidence: read
- severity: medium
- fix: apps/chart/src/useChartDiagram.tsx
- size: design
- cause: whole-scene placement preserves old page parents
- confidence: likely

## Auto layout is enabled on an empty chart
- where: apps/chart/src/autoLayout.ts:19 (useAutoLayoutCommand)
- scenario: Open an empty chart of a type with a layout, or delete its last shape. Arrange › Auto layout is still enabled because it checks only whether the type supplies an algorithm. Invoking it cannot write any layout changes. The menu should disable the command when there is nothing to arrange.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enablement checks algorithm availability alone
- confidence: sure

## Deleting a selected plot mark leaves its data behind
- where: apps/chart/src/ChartWorkspace.tsx:44 (ACTIONS)
- scenario: Select an individual slice mark in a pie chart and press Delete. The sequence-aware action sends the mark through ordinary scene deletion, so the slice disappears from the scene while its value remains in the plot root and the Data panel. The next data edit recompiles the plot from the same spec and the deleted slice reappears. Delete should either apply a supported data-level edit or decline deletion of a generated mark.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing
- size: design
- cause: generated plot children routed through ordinary scene deletion
- confidence: likely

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
