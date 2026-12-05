## A text edit's "did the text change" check compiles with textMeasure, not the view's measure, so it can undo an unrelated history entry
- where: packages/plot/src/editing/textEdit.ts:27 (compiledText)
- scenario: `PlotView` with a custom `measure` (or any host whose plot was compiled with one) opens the text editor on a chart text and closes it. `foldPlotText` decides whether the editor wrote anything by comparing the node's text with `compiledText`, which recompiles the spec under the hard-coded `textMeasure`. Any kind whose marks or keys depend on measured size (layout that adds, drops or re-keys a text mark) then compares against the wrong compile. If the editor wrote nothing, `scene.undo()` runs anyway and undoes the user's previous, unrelated edit. It should compile with the measure the plot was drawn with. `foldPlotText`/`usePlotTextEdit` take no `measure`, so `PlotView` cannot pass its own.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/textEdit.ts, packages/plot/src/PlotView.tsx
- size: function
- cause: measure hard-coded, not threaded
- confidence: likely

## Handles are placed from the root's document-reading pose: they ignore scroll offsets and the root's rotation
- where: packages/plot/src/editing/handleLayer.ts:44 (plotOrigin)
- scenario: a plot sits inside a scrolled container, or its root has a rotation. `plotOrigin` reads `worldPoses(scene, 'document')`, which gives the position the document stores, not the shown one, and keeps only `x`/`y`. The default `fromPlot`/`toPlot` therefore translate by the unscrolled, unrotated corner. Hit regions then sit away from the drawn marks by the scroll offset, or along the unrotated axes, and a drag maps the pointer into the plot wrongly. Presses arrive in the shown world, so the frame should read 'shown' and compose the root's full pose, rotation included.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/handleLayer.ts
- size: function
- cause: translation-only frame from the document reading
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
