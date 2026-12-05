## A drag that ends with the spec unchanged still commits an "Edit value" history entry and fires onChange
- where: packages/plot/src/editing/dragAction.ts:111 (createPlotDragAction onEnd)
- scenario: press a bar's handle, move the pointer, and release it back where it was pressed (or past a clamp, or by less than the editor's snap step). `next !== null`, so `commit` runs; the default `commitPlotToScene` → `replacePlotData` always batches an update, a removeMany and re-adds every mark, so the history gets an "Edit value" entry that changes nothing, Undo spends a step on it, and `PlotView`'s `onChange` reports an edit. It should commit nothing when the proposed spec equals `trait.data` (structurally), the same way a still click commits nothing.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/dragAction.ts (or packages/plot/src/plotScene.ts replacePlotData)
- size: function
- cause: no equality check between proposed and pressed spec
- confidence: likely

## The drag preview only shows marks that already exist; marks the proposed spec adds never appear and marks it drops stay at their old pose
- where: packages/plot/src/editing/dragAction.ts:101 (previewIds)
- scenario: drag an xychart bar above the y scale's current top so the domain grows and the axis gains or loses ticks (`axis:left:tick:<i>`, `:label:<i>`, `:grid:<i>` keyed by index). `previewIds` filters the redrawn specs to ids already in the scene, so new ticks/labels are missing during the drag and the old surplus ones keep drawing at their pre-drag poses with old text; the chart jumps on release. The preview should cover added marks (or hide removed ones) so it matches what commit draws.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/dragAction.ts
- size: function
- cause: preview limited to existing node ids
- confidence: likely

## A press inside a short box handle near its point handle goes to the box, not the point handle the comment says wins
- where: packages/plot/src/editing/handleLayer.ts:107 (handleAffordance)
- scenario: overlapping regions are ranked by screen distance to each region's center (`regionDistance2` in core), a box's center being its middle. For a box handle only a few px wide (a short gantt task span) with a point handle at its end, a press 3px inside the end is 3px from the point but ~1px from the box center, so the box (move) wins and the end (resize) handle is unreachable from inside the bar. Sorting boxes first only settles exact ties; it does not make "a point handle inside one" win as the comment claims.
- evidence: read (core/src/affordances/hitAffordanceRegions.ts:58-67, 91-108)
- severity: low
- fix: packages/plot/src/editing/handleLayer.ts
- size: function
- cause: box ranked by distance to its center
- confidence: likely

## Files read
packages/plot/src/PlotView.tsx
packages/plot/src/axes.ts
packages/plot/src/chartTitle.ts
packages/plot/src/editing/createPlotEditingContribution.ts
packages/plot/src/editing/dragAction.ts
packages/plot/src/editing/editors.ts
packages/plot/src/editing/handleLayer.ts
packages/plot/src/editing/lists.ts
packages/plot/src/editing/schemaKit.ts
packages/plot/src/editing/schemaTypes.ts
packages/plot/src/editing/schemas.ts
packages/plot/src/editing/textEdit.ts

<!-- done: 3 findings, files read: 12 -->
