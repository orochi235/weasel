## Closing an unchanged text edit on a renamed mark can undo an unrelated change
- where: packages/plot/src/editing/textEdit.ts:27 (compiledText)
- scenario: A host imports a plot with reassigned node IDs and the original plot mark keys, as supported by plotMarkKeyOf. Open its title and close without changing it. The text editor records no entry, but slicing the reassigned ID fails to find the compiled title, so foldPlotText undoes the previous scene edit and drops its redo. Closing the title should preserve that edit and its history.
- evidence: read
- severity: medium
- size: line
- cause: mark key inferred from node ID
- confidence: sure

## Handles can claim input on a layer hidden in the current view
- where: packages/plot/src/editing/handleLayer.ts:171 (regionsAt)
- scenario: In a view that hides the chart layer via layerVisibility, press where a Gantt bar would be. The scene still holds a visible bar and the LOD query alone does not check view layer visibility, so the invisible handle can claim the press and a drag can edit the chart. The view should offer no handle there.
- evidence: read
- severity: medium
- size: function
- cause: view layer visibility omitted from hit testing
- confidence: sure

## A mark's handle visibility is decided by its first sibling
- where: packages/plot/src/editing/handleLayer.ts:114 (placedHandles)
- scenario: Use a per-node LOD policy that draws the first plot child but suppresses an editable bar. The suppressed bar still claims input at its old position. Conversely, suppressing only the first child disables handles on the visible bars. ChromeState.drawnNow calls for checking each candidate node.
- evidence: read
- severity: medium
- size: line
- cause: one child's LOD decision reused for the whole plot
- confidence: sure

## A drag keeps using its old axis after the host resizes the chart
- where: packages/plot/src/editing/dragAction.ts:108 (createPlotDragAction)
- scenario: Drag a bar in a responsive PlotView and change its height before release while keeping the same data prop. The props sync redraws at the new height with the same data object, so current() passes and the old axis and size still determine the preview and release value. The resulting value can differ from what the pointer indicates on the resized chart. A changed layout should invalidate the drag or update its coordinate mapping.
- evidence: read
- severity: medium
- size: function
- cause: stale check only compares plot data identity
- confidence: sure

## Locking a plot during a drag still allows the drag to commit
- where: packages/plot/src/editing/dragAction.ts:108 (createPlotDragAction)
- scenario: Begin a value drag on an unlocked bar, then have the host lock its root before release. A fresh press would reject the handle, but the ongoing drag tests only data identity and replacePlotData still writes the locked plot. Releasing should leave the newly locked plot unchanged.
- evidence: read
- severity: medium
- size: line
- cause: no lock revalidation during drag
- confidence: sure

## A resize regenerates old plot marks after a transform removes the plot trait
- where: packages/plot/src/editing/resizeFollower.ts:16 (resized)
- scenario: A transform writer resizes a plot group and replaces its data with ordinary group data in the same batch. The follower reads the replacement, gets null from plotRootOf and falls back to the old chart trait. Its finish step appends operations that rebuild old chart marks even though the final group no longer represents a chart. The follower should honor the writer's removal of the trait.
- evidence: read
- severity: low
- size: line
- cause: removed plot trait treated as missing data override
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
