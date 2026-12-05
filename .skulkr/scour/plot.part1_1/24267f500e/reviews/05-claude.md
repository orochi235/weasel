## Default plot frame ignores a rotated root: handles and drag readings land in the wrong place
- where: packages/plot/src/editing/handleLayer.ts:48 (plotOrigin, createPlotFrame)
- scenario: a host scene (not PlotView) holds a plot root with `rotation` on its RectPose (`plotSizeOf` explicitly reads the size "unrotated", so rotated roots are anticipated) → `createPlotFrame`'s default `toPlot`/`fromPlot` only translate by the root's world x,y, so every handle is placed in the unrotated frame and a drag reads the pointer unrotated; the handle sits off the mark and a drag moves the value along the wrong axis. Should apply the root's world transform (rotation about its center, any scale), not just its corner.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/handleLayer.ts
- size: function
- cause: frame default is translation only
- confidence: likely

## A still or round-trip drag commits a no-op "Edit value" undo entry
- where: packages/plot/src/editing/dragAction.ts:112 (createPlotDragAction onEnd)
- scenario: press a handle, move the pointer and bring it back to where it started (or any move the editor clamps to the same value) → `next !== null`, so `commit` runs `replacePlotData` with a spec equal to the current one: an undo entry that changes nothing, and PlotView's `onChange` reports an edit. Should skip committing when the proposed spec equals the root's current data (structurally).
- evidence: read
- severity: low
- fix: packages/plot/src/editing/dragAction.ts
- size: line
- cause: commit gated on movement, not on change
- confidence: likely

## Drag preview leaves marks the proposed spec drops showing at their old poses
- where: packages/plot/src/editing/dragAction.ts:101 (previewIds/previewPose)
- scenario: a drag whose proposed spec changes the mark set (an axis rescale that yields fewer ticks, so `axis:left:tick:7`/`label:7` vanish) → `previewIds` lists only ids in the new specs, so the vanished marks keep drawing from the scene at their pre-drag poses during the preview, beside the new ticks; only the commit removes them. Should hide marks under the root that the redraw no longer holds.
- evidence: read
- severity: low
- size: function
- cause: preview covers only the new spec's ids
- confidence: likely

## Bold chart title is measured at regular weight
- where: packages/plot/src/chartTitle.ts:17 (chartTitle)
- scenario: any titled chart → `textMark` measures `title` with `theme.font` (no weight; `PlotMeasure` has no weight input) but paints it with `fontWeight: 700`; the bold glyphs are wider than the mark's pose width, so the box (used for hit-testing the double-click text edit and for centering) is narrower than the drawn text, and a renderer laying out to the box width can wrap or clip a long title. Should measure with the weight it paints.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/text.ts, packages/plot/src/measure.ts
- size: function
- cause: measure ignores bold
- confidence: likely

## foldPlotText compares against text compiled with textMeasure, not the view's measure
- where: packages/plot/src/editing/textEdit.ts:28 (compiledText)
- scenario: PlotView with a custom `measure` prop (marks compiled with it via `replacePlotData`) → `compiledText` recompiles with `textMeasure`; if compile output depends on measure (mark set or layout differs, e.g. a key present under one measure only), the "did the text change?" check reads `undefined` and undoes an unrelated history entry when the typed text equals what was shown. Should use the same measure the view compiles with (thread `measure` through `usePlotTextEdit`), or read the pre-edit text from the history rather than recompiling.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/textEdit.ts, packages/plot/src/PlotView.tsx
- size: function
- cause: hard-coded measure; option dropped on one path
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

<!-- done: 5 findings, files read: 12 -->
