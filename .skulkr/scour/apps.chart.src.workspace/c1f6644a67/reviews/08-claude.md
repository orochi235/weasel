## Box participants on heads that already make up a whole box replaces that box with a bare one, dropping its label and colors
- where: apps/chart/src/SequenceEdits.tsx:86 (SequenceEdits, "Box participants" button)
- scenario: a sequence has box `b1` { label: "Backend", members: [P1, P2] }; select heads P1 and P2 and click "Box participants". `addBox(data, { id: freshSeqId(data,'b'), members: [P1,P2] })` empties `b1` out of `others` and appends a new `{ id: 'b2', members }` with no label or style, so the commit (one undo entry) visibly loses the box's title and colors while regrouping nothing. The button should be hidden or a no-op when the selected participants are already exactly one box's members (or keep that box's label/style).
- evidence: read (packages/diagram/src/sequence/author.ts:96-111 addBox)
- severity: low
- fix: apps/chart/src/SequenceEdits.tsx
- size: line
- cause: button shown without checking for an existing identical box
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
