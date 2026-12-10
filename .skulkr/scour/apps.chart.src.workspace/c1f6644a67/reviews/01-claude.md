# Findings: apps.chart.src.part1_1

## "Box participants" on the members of a labeled box throws away its label and colors
- where: apps/chart/src/SequenceEdits.tsx:88 (SequenceEdits, Box participants button)
- scenario: a sequence has box `b1` with `label: 'Backend'` and `colors`, holding participants P1 and P2. The user selects both heads and clicks "Box participants", which the panel shows whenever any participant is selected. `addBox` takes P1 and P2 out of every box they were in, so `b1` is left empty and dropped, and then it adds a fresh box with a new id and no label or colors. The diagram looks the same except that the label and fill are gone, and an undo entry is recorded for that. It should do nothing when the selection is already exactly one box's members, or keep that box's label and colors. The same thing happens when the selection is a superset of a box's members: the old box's label is lost instead of being carried over.
- evidence: read (`addBox` in packages/diagram/src/sequence/author.ts:96-110 drops a box once all its members are taken, and the new box is built from `{ id: freshSeqId(data, 'b'), members }` only)
- severity: low
- fix: apps/chart/src/SequenceEdits.tsx
- size: line
- cause: new box built without the label/colors of the box it supersedes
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
