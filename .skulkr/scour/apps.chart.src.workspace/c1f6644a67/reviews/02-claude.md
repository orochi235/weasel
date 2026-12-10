## Sequence panel's open/closed start state is not recomputed when Undo reverses a New/Open/Import
- where: apps/chart/src/ChartWorkspace.tsx:145 (ChartWorkspace, `key={replaced}` on SequencePanel); apps/chart/src/SequencePanel.tsx:63 (collapsed initial state)
- scenario: a chart holding a sequence → File › New… with a flowchart template: `showFirstPage` bumps `replaced`, SequencePanel remounts and starts collapsed (no sequence). Undo restores the sequence, but nothing bumps `replaced`, so the panel stays collapsed although the chart again holds a sequence. The reverse happens too (Open a chart with a sequence, Undo → panel open over an empty chart). The panel's doc says it is open from the start when the chart holds a sequence; "the chart was replaced" is signaled only from the three commands, not from the scene's history.
- evidence: read
- severity: low
- fix: apps/chart/src/ChartWorkspace.tsx
- size: function
- cause: replacement signaled by command callback, not scene change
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

<!-- done: 1 findings, files read: 11 -->
