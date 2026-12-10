## Fragment picker silently refuses to retype a selected multi-section fragment to a single-section type, yet still changes the tool's default
- where: apps/chart/src/SequencePanel.tsx:101 (SequencePanel, Fragment `onSelectionChange`)
- scenario: select an `alt` fragment with two sections, pick `opt` in the Fragment picker → `setFragmentType` returns the data unchanged (a multi-section fragment takes only another multi-section type), `commitSelected` writes nothing, and the picker snaps back to `alt` with no message; meanwhile `setFragment('opt')` has changed what the fragment tool adds next. Expected: either the single-section types are disabled while such a fragment is selected, or the refusal is reported, and the tool default isn't changed by a retype that didn't happen.
- evidence: read (packages/diagram/src/sequence/authorSteps.ts:221 `setFragmentType`)
- severity: low
- fix: apps/chart/src/SequencePanel.tsx
- size: function
- cause: picker options not filtered by what the selection can take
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

<!-- done: 1 findings, files read: 11 -->
