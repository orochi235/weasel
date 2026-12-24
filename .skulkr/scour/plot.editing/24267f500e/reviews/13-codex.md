## A single culled child disables all handles in its plot
- where: packages/plot/src/editing/handleLayer.ts:114 (placedHandles)
- scenario: A host uses the documented drawnNow projection and culls the first child, such as a background mark, while leaving a bar visible → the entire plot is skipped and the bar cannot be dragged. If a later child is culled while the first stays visible, that child's handle can still intercept a press. Handle hit testing should follow the visibility of each editable mark.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: using the first child as a proxy for every mark's visibility
- confidence: sure

## Closing an untouched text editor on a pasted chart can undo the paste
- where: packages/plot/src/editing/textEdit.ts:27 (compiledText)
- scenario: Paste a chart into an editable scene, open its title editor, then close it without changing text. Paste assigns fresh IDs to the marks as modeled in dragAction.test.ts. Slicing the title node's ID fails to recover its key, so compiledText returns undefined and foldPlotText undoes the previous history entry and drops redo despite the editor having written no entry.
- evidence: read
- severity: high
- fix: 
- size: line
- cause: deriving the mark key from its scene ID instead of its trait
- confidence: sure

## Locking a chart during a value drag still sends the edit to commit
- where: packages/plot/src/editing/dragAction.ts:108 (createPlotDragAction)
- scenario: Start dragging a bar, then have the host lock its chart root before pointer-up. The lock does not replace plot data, so the drag keeps supplying previews and release still calls the commit. The default commit attempts a scene update and the scene's lock guard throws. The drag should stop editing when the chart becomes locked.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: validating current data identity alone
- confidence: sure

## Resizing a chart during a value drag leaves the drag on the old axis geometry
- where: packages/plot/src/editing/dragAction.ts:55 (pressOf), packages/plot/src/editing/dragAction.ts:108 (createPlotDragAction)
- scenario: Begin dragging a bar, then resize the plot from the host while retaining the same chart data. The resize follower recompiles the chart, but the active drag still accepts the data identity and uses its press-time size for both pointer-to-value conversion and preview layout. The preview brings back the old dimensions and release can store a value inconsistent with the resized axis. The gesture should be invalidated or rebased when the layout changes.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: drag validity ignores changes to layout inputs
- confidence: sure

## A resize follower redraws a plot after an earlier follower removes its plot trait
- where: packages/plot/src/editing/resizeFollower.ts:16 (resized)
- scenario: A host composes a follower that converts a plot group into a plain group on resize by returning root data without the plot trait and recording a corresponding data write in finish. The plot follower receives that replacement but falls back to the stored trait in both paths, so it previews a chart and appends chart mark operations for a group that no longer represents a chart.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: conflating omitted data with replacement data that has no plot trait
- confidence: sure

## Schema types allow applying a chart's tables to a different chart kind
- where: packages/plot/src/editing/schemas.ts:30 (plotSchemaOf), packages/plot/src/editing/schemas.ts:39 (plotTablesIn)
- scenario: A host caches a pie schema while showing a pie, then switches the selected chart to a radar before refreshing the form. Passing the radar data to the cached slices table's count typechecks because plotSchemaOf returns PlotSchema for the entire PlotData union. The pie implementation reads slices.length and throws. The schema API should preserve the kind association or validate it when the host uses the schema.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/schemaTypes.ts
- size: design
- cause: widening kind-specific schema callbacks to the whole plot union
- confidence: sure

## Files read

packages/plot/src/editing/createPlotEditingContribution.ts
packages/plot/src/editing/dragAction.ts
packages/plot/src/editing/editors.ts
packages/plot/src/editing/handleLayer.ts
packages/plot/src/editing/lists.ts
packages/plot/src/editing/redrawn.ts
packages/plot/src/editing/resizeFollower.ts
packages/plot/src/editing/schemaKit.ts
packages/plot/src/editing/schemaTypes.ts
packages/plot/src/editing/schemas.ts
packages/plot/src/editing/textEdit.ts

<!-- done: 6 findings, files read: 11 -->
