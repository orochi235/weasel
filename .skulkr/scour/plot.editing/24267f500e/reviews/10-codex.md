## The first child’s draw state controls every plot handle
- where: packages/plot/src/editing/handleLayer.ts:114 (placedHandles)
- scenario: A host gives one plot child a LOD rung of `none`. If that child happens to come first, visible bars lose their handles. If it comes later, its own invisible handle can still capture the pointer. `drawnAsIn` reports individual nodes as well as descendants of summarized groups, so hit testing should consult each candidate mark.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/handleLayer.ts
- size: line
- cause: first-child draw state used as a proxy for the subtree
- confidence: sure

## A value drag can commit after its target is locked
- where: packages/plot/src/editing/dragAction.ts:108 (createPlotDragAction)
- scenario: Start dragging a bar, then have the host lock the chart or hide it before release. The handle layer excludes locked and hidden nodes on the initial press, but the ongoing drag checks only the root's data identity and can still preview and commit a value edit.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/dragAction.ts
- size: function
- cause: ongoing validity check omits current editability
- confidence: sure

## Redraw previews keep surviving marks in their old stacking slots
- where: packages/plot/src/editing/redrawn.ts:28 (redrawnMarks)
- scenario: Put an annotation between two marks under a chart root and resize the chart. The preview updates both marks in their existing slots, so the later mark can paint over the annotation. On release, `plotMarkOps` replaces the marks as one block at the first mark's slot, putting the annotation above both. Overlapping content can visibly change stacking at release.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/redrawn.ts, packages/plot/src/editing/resizeFollower.ts, packages/plot/src/editing/dragAction.ts
- size: design
- cause: preview retains existing positions while commit rebuilds a contiguous mark block
- confidence: sure

## A resize can rebuild marks after a transform writer removes the plot trait
- where: packages/plot/src/editing/resizeFollower.ts:16 (resized)
- scenario: An earlier transform writer supplies replacement data without `plot` while resizing a plot group, for example to turn it into a static group of marks. The follower reads the final data through `writtenBy`, falls back to the old trait, and appends a chart redraw even though the resulting node is no longer a plot.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/resizeFollower.ts
- size: line
- cause: explicit replacement data treated as absent when it has no plot trait
- confidence: sure

## Closing unchanged text on a duplicated chart can undo the duplication
- where: packages/plot/src/editing/textEdit.ts:27 (compiledText)
- scenario: Duplicate a titled plot with the standard Duplicate action, then open and close the copy's title without typing. Duplicate mints new node IDs while preserving mark data and its key. The ID suffix lookup misses the compiled title, so folding treats the unchanged text as a write and undoes the latest entry, which can be Duplicate itself. Use the persisted mark key, with the existing legacy fallback.
- evidence: read
- severity: high
- fix: packages/plot/src/editing/textEdit.ts
- size: line
- cause: compiled mark identity inferred from a regenerated scene ID
- confidence: sure

## Text folding can undo an unrelated edit when the text editor made no write
- where: packages/plot/src/editing/textEdit.ts:57 (foldPlotText)
- scenario: Edit a chart whose marks were laid out with a different measurement from the current editor hook, and close without changes. If the current compile omits the edited mark, the text comparison fails. The unconditional undo then takes the previous chart or document edit and drops its redo. Folding needs evidence of the specific text transaction from the editor, since its close callback also runs when no write was made.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/textEdit.ts, packages/text-tools/src/editor/useSceneTextEdit.ts
- size: design
- cause: text comparison used as proof of history ownership
- confidence: likely

## The schema lookup loses the chart type required by its callbacks
- where: packages/plot/src/editing/schemas.ts:30 (plotSchemaOf)
- scenario: A host caches a pie schema for its inspector and changes the current chart to XY. Calling the cached table's count with the new chart typechecks because the lookup returned `PlotSchema<PlotData>`, then throws when the pie table reads `data.slices.length`. The callback types should preserve the chart kind selected at lookup.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/schemas.ts, packages/plot/src/editing/schemaTypes.ts
- size: design
- cause: kind-specific schema widened to callbacks accepting any chart
- confidence: sure

## The editor lookup accepts chart data of an unrelated kind
- where: packages/plot/src/editing/editors.ts:61 (plotEditorOf)
- scenario: A host obtains the XY editor for a selected chart and caches it for a drag. After the host replaces the chart with a pie, calling the cached editor's `hold` on the current pie typechecks, then the XY domain calculation accesses missing XY data. The lookup should preserve the input's chart kind in the editor's callback types.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/editors.ts
- size: design
- cause: kind-specific editor widened to callbacks accepting any chart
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

<!-- done: 8 findings, files read: 11 -->
