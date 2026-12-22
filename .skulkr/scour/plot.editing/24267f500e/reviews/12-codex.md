## A plot handle drag still commits after its target becomes locked
- where: packages/plot/src/editing/dragAction.ts:108 (createPlotDragAction)
- scenario: Start dragging a pie slice, then lock the root from the host while the pointer is held. Locking preserves the root's plot data reference, so the action keeps previewing and writes the new value on release. The locked plot should stop accepting the edit. Hiding the root or locking or hiding the pressed mark has the same gap.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: ongoing validity only compares the plot spec reference
- confidence: sure

## A handle can grab a mark the view does not draw
- where: packages/plot/src/editing/handleLayer.ts:113 (placedHandles)
- scenario: Keep a chart's first child at full detail and use a node LOD rung of none on an editable mark farther down the child list. The handle for that invisible mark still claims a pointer press at its old location. Conversely, a none rung on the first child suppresses all the other handles, even for marks drawn in full. The view exposes visibility for each child independently.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: one child's draw state stands in for every mark's draw state
- confidence: sure

## Closing an unchanged text editor on a duplicated chart can undo the duplication
- where: packages/plot/src/editing/textEdit.ts:27 (compiledText)
- scenario: Duplicate a titled chart with the scene's clone operation, which assigns new IDs to the root and its children while retaining mark data. Open the duplicate's title and close without typing. The child ID no longer encodes the mark key under the new root ID, so the compiled-text lookup misses and folding calls undo and clears redo despite the editor having written nothing. The clone can disappear when duplication was the latest history entry.
- evidence: read
- severity: high
- fix: —
- size: function
- cause: mark key is derived from a reassigned scene ID
- confidence: sure

## A saved plot schema accepts a different kind and can throw during a table walk
- where: packages/plot/src/editing/schemas.ts:30 (plotSchemaOf)
- scenario: A host obtains the schema from Gantt data and carries it across a switch to pie data. The returned type accepts any PlotData in every field and table and plotTablesIn accepts the pair. The Gantt sections table's count reads the missing sections array when walking its nested tasks table. The schema contract should restrict its inputs to the kind it describes.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/schemaTypes.ts
- size: design
- cause: chart-kind type erased in the schema lookup
- confidence: sure

## Resizing a chart during a value drag leaves the drag using the old layout
- where: packages/plot/src/editing/dragAction.ts:56 (pressOf)
- scenario: Start dragging an XY bar, then have the host resize the chart during the gesture without changing its data spec. The drag keeps using the old height to convert the pointer into a value and to lay out its preview. Releasing at a position on the new axis commits a value from the old axis. The drag should either refresh its layout or stop when the captured layout becomes stale.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: captured size is omitted from drag validity
- confidence: sure

## Resize regenerates plot marks even when a preceding writer removed the plot trait
- where: packages/plot/src/editing/resizeFollower.ts:16 (resized)
- scenario: A transform follower installed before plot editing converts a chart to a plain group by writing replacement data with no plot trait while resizing it. The plot follower reads the staged data, falls back to the old trait, and adds mark rebuild ops for a group that will no longer be a plot. The explicit replacement data should control whether plot layout runs.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: missing trait in replacement data is treated as missing replacement data
- confidence: sure

## A resized plot can preview a different stacking order than its commit
- where: packages/plot/src/editing/redrawn.ts:32 (redrawnMarks)
- scenario: Add an ordinary annotation child between two marks of a chart, overlapping the later mark. Resize the chart. The preview overrides the mark in its original slot, so it still paints over the annotation. The commit rebuilds all chart marks in consecutive slots starting at the first old mark, putting the annotation above the later mark. The preview should show the same stacking as the commit.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/resizeFollower.ts, packages/plot/src/plotScene.ts
- size: design
- cause: preview preserves existing child slots while commit compacts mark slots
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

<!-- done: 7 findings, files read: 11 -->
