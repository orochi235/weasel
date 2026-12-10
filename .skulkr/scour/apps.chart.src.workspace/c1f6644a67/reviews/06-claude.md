# Findings: apps.chart.src.part1_1

No defects found that I would defend to a fixer. I checked these candidates against their callees and they are all guarded:

- "Add section" / "Remove section" applied to every selected fragment: `addSection` skips single-section types, and `removeSection` keeps a fragment's only section (packages/diagram/src/sequence/authorSteps.ts:204-218).
- The fragment picker on a multi-section fragment: `setFragmentType` refuses a single-section type.
- "Box participants" over participants already boxed: `addBox` strips them from their other boxes first.
- Stale closures in the grid and snap toggles: `useCommand` reads `run` and `options` through `useLatest` (packages/routing/src/interactions/actions/useCommand.ts:66).
- The New dialog's `initial` template id: `PAGE_TEMPLATES` is keyed by diagram type id, so `FLOWCHART_TYPE.id` is a member.
- `arrowNameOf` matching `both` and `async` that a message leaves unset: both sides of each comparison come out `false`.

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
