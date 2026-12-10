# Findings: apps.chart.src.part1_1

No defects found that I would defend to a fixer. Checked and cleared along the way:

- `SequenceEdits` Add/Remove section fold over every selected fragment, but `addSection`/`removeSection`
  (packages/diagram/src/sequence/authorSteps.ts:204, 214) already skip single-section types and a fragment's only section.
- `SequenceEdits` Box participants: `addBox` moves members out of any box they were already in.
- `chartCommands` toggles close over the pref values, but `useCommand` runs through `useLatest`, so there are no stale closures.
- `ChartWorkspace` and its panels read the scene during render; `useScene` in `Modes` subscribes, so every change re-renders them.
- `NewChart` keeps the theme: `documentSpecs` writes `diagram:theme` into the drawn doc, and `addDocumentScene` puts it in the scene.
- `TemplateDialog`'s `initial={FLOWCHART_TYPE.id}` matches a template id, since graph templates are keyed by type id.
- `chartPrefs()` is memoized, so `EditorShell` gets one store object.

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
