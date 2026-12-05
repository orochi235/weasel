## A drag that ends on the value it started from still commits an empty "Edit value" undo entry
- where: packages/plot/src/editing/dragAction.ts:111 (createPlotDragAction → onEnd)
- scenario: drag a gantt task's end a few pixels, so it snaps back to the same day (or move any handle and return it). `setGanttEndDay` and the other kinds' edits return `data` itself when nothing changes, but `onEnd` only checks `next === null` (the pointer moved), so `commit` → `replacePlotData` runs a batch that rewrites the root with identical data and rebuilds every mark. The user gets an "Edit value" undo step that does nothing, and the marks are rebuilt for no reason. Expected: no commit when the proposed spec is the pressed root's own `trait.data`.
- evidence: read (gantt/edit.ts:30,46,51 return `data` unchanged; plotScene.ts:112 always batches)
- severity: medium
- fix: packages/plot/src/editing/dragAction.ts (keep `trait.data` in `PlotPress`, skip commit when proposed === it)
- size: line
- cause: no identity check before commit
- confidence: sure

## Box handles claim the pointer over editable text, so double-clicking a gantt task name or timeline period label inside its bar does not open the text editor
- where: packages/plot/src/editing/handleLayer.ts:108 (handleAffordance), packages/plot/src/editing/createPlotEditingContribution.ts:29
- scenario: a gantt task whose name fits inside its bar (gantt/compile.ts:131, datum `edit: 'task'`), or a timeline period label drawn inside the period box (timeline/compile.ts:49, datum `edit: 'period'`). The editor gives the bar/box a `box` handle (gantt/editor.ts:33-35, timeline/editor.ts:37), which becomes a rect region with `strength: 'exclusive'` and `claimedKinds: ['pointer']` covering the whole bar. A press there is the handle layer's hit, and `pointerDown`/`click` on it are bound to the no-op `plot.grabHandle`; the text preset's `enterTextEditAt` binds `doubleClick` to a node target (`kindOf: isBody`), which the affordance hit no longer is. Expected: a double-click on the label opens it in place, as the PlotView docstring promises for "its text"; only labels outside the bar are editable this way.
- evidence: read (did not run; dispatcher precedence for an exclusive affordance over a node `doubleClick` inferred from the region's claim)
- severity: medium
- fix: packages/plot/src/editing/handleLayer.ts, packages/plot/src/editing/createPlotEditingContribution.ts (bind doubleClick on the handle target to text edit, or carve the text mark's rect out of the box / don't claim double-clicks)
- size: function
- cause: exclusive box region overlaps editable text marks
- confidence: likely

## The default plot frame translates by the root's corner only, so a rotated (or scaled) plot root gets handles and drag readings in the wrong place
- where: packages/plot/src/editing/handleLayer.ts:43 (plotOrigin), :57 (createPlotFrame)
- scenario: a plot root placed in an editing scene (plotSpecs into a SceneCanvas with select/rotate) is rotated 90°, or sits inside a rotated group. `plotOrigin` reads the world pose's `x, y` only and `createPlotFrame` adds/subtracts that offset, ignoring the root's `rotation` (RectPose carries one; plotSizeOf's doc names it). Handles are drawn at unrotated positions off the visible marks, and `toPlot` maps the pointer into the wrong plot point, so a drag edits the wrong value. Expected: the default frame inverts the root's whole world transform.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/handleLayer.ts
- size: function
- cause: translation-only default frame
- confidence: likely

## Handles are placed from the document pose, while presses arrive in the shown world, so a plot inside a scrolled container has offset handles
- where: packages/plot/src/editing/handleLayer.ts:44 (plotOrigin)
- scenario: a plot root inside a container node whose content is scrolled. `worldPoses(scene, 'document')` ignores the scroll offset (poseFrame.ts:105-107 — "shown" moves scrolled content by its offsets), but hit-testing and `ctx.world` are in the shown world, so every handle sits the scroll offset away from its mark, and the drag's `toPlot` is off by the same amount. Expected: read `'shown'` for placing handles and reading the pointer.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/handleLayer.ts
- size: line
- cause: wrong pose reading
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

<!-- done: 4 findings, files read: 12 -->
