## Default plot frame translates by the root's corner and ignores its rotation, so handles and drags land wrong on a rotated chart
- where: packages/plot/src/editing/handleLayer.ts:44 (plotOrigin), :60 (createPlotFrame)
- scenario: a plot root is rotated, for example with the `edit` preset PlotView mounts, or by a host that places the chart rotated. `worldPoses` returns a pose that carries `rotation`, but `plotOrigin` keeps only `x, y`, and `toPlot`/`fromPlot` just add or subtract that corner. Handles get drawn at their unrotated spots, presses miss the marks, and a drag maps the pointer onto the wrong axis. It should carry points through the root's full world pose (rotation about its center), or `toPlot`/`fromPlot` should go through the scene's pose frame.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/handleLayer.ts
- size: function
- cause: translation-only default frame
- confidence: likely

## A drag that ends where it started still commits an "Edit value" undo entry
- where: packages/plot/src/editing/dragAction.ts:107 (createPlotDragAction onEnd)
- scenario: press a bar's handle, move the pointer, then bring it back so the proposed spec equals the current one, and release. `next !== null`, so `commit` calls `replacePlotData`. That rebuilds every mark and pushes an "Edit value" entry that changes nothing (and `onChange` fires). It should skip the commit when the proposed data matches the root's current data.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/dragAction.ts
- size: line
- cause: no equality check before commit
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

<!-- done: 2 findings, files read: 12 -->
