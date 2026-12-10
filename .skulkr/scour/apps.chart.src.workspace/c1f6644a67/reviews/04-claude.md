# Findings: apps.chart.src.part1_1

No defects found. Calls traced and found guarded: `removeSection` (keeps a fragment's only section), `addSection`
(skips single-section types), `setFragmentType`, `setMessageActivation` (undefined clears), `setAutonumber`,
`removeMarksOf` (returns the same data when nothing is removed, so the `uncreated !== data` test holds), `addBox`
(moves members out of earlier boxes), `removeBox`, `setParticipantOutline`, `useCommand` (reads `run`/`options`
through `useLatest`, so the toggle closures are not stale), `chartPrefs` (memoized store), and
`replaceChart`/`replaceChartWithDocument` (one batch each).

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

<!-- done: 0 findings, files read: 11 -->
