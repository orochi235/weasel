## Rotated box handles claim presses outside their marks
- where: packages/plot/src/editing/handleLayer.ts:115 (handleAffordance)
- scenario: Rotate a Gantt plot with a long task bar by 45 degrees. A press in a corner of the bar's world bounding rectangle, well away from the diagonal bar and both endpoints, starts moving the task. The body handle should only claim points inside the transformed bar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transformed rectangle hit-tested as its axis-aligned bounds
- confidence: sure

## Plot handles stay at document coordinates when their container scrolls
- where: packages/plot/src/editing/handleLayer.ts:66 (createPlotFrame)
- scenario: Place an editable plot inside a scrollable scene container and scroll it by more than the handle hit radius. The mark moves on screen while the plot handle still claims its old position. Hovering or pressing the visible handle position should use the same scrolled frame as the rendered mark.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: document pose used for interactive geometry
- confidence: sure

## Hidden or locked marks retain active drag handles
- where: packages/plot/src/editing/handleLayer.ts:92 (plotHandles)
- scenario: In a scene that embeds a plot, hide or lock an individual editable bar node while its root stays visible and unlocked. Its targetless handle still intercepts presses and can rewrite the plot through the root. That mark should stop contributing a handle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: eligibility checks cover the root only
- confidence: sure

## A null affordance payload crashes plot drag startup
- where: packages/plot/src/editing/handleLayer.ts:39 (plotHandleScratchOf)
- scenario: A host calls the exported scratch reader with an affordance carrying `payload: null`, which its unknown payload type accepts. The reader dereferences null instead of returning null for a non-plot hit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete payload guard
- confidence: sure

## A live plot data refresh is overwritten by a drag already in progress
- where: packages/plot/src/editing/dragAction.ts:112 (createPlotDragAction)
- scenario: Start dragging the first bar in PlotView, then have the parent supply new data updating a second bar before release. The drag proposal holds the press-time spec and writes it back on release, reverting the second bar. The newer update should survive, or the stale drag should be canceled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale proposal committed without checking the root revision
- confidence: sure

## Drag previews leave removed marks visible and omit new marks
- where: packages/plot/src/editing/dragAction.ts:104 (createPlotDragAction)
- scenario: Drag a bar far enough to refit its automatic axis and produce a different number of ticks. Marks whose keys disappear receive no preview override and remain visible, and new tick keys are filtered out because they have no scene node. The preview should show the proposed axis as it will look after release.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: preview restricted to overriding existing nodes
- confidence: sure

## Dragging without changing a value still creates an undo entry
- where: packages/plot/src/editing/dragAction.ts:113 (createPlotDragAction)
- scenario: With a vertical XY chart containing an exactly representable value like 6 on a 0–10 axis, drag its handle horizontally past the drag threshold without changing y. The editor returns the original spec, yet release replaces every mark and adds an "Edit value" undo entry. An unchanged value should leave the scene and undo stack alone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer motion used as the only commit condition
- confidence: sure

## Redo reinstates text the chart editor rejected
- where: packages/plot/src/editing/textEdit.ts:52 (foldPlotText)
- scenario: In a pie chart with `showData`, replace a numeric legend value with `oops` and close the editor. The numeric setter rejects it and the fold undoes the raw text write, but Redo brings `oops` back into the legend while the slice's value and root spec stay unchanged. Rejected input should leave no history entry that can replay it.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/useSceneTextEdit.ts, packages/text-tools/src/editor/sceneTextDrafts.ts
- size: design
- cause: validation follows a recorded scene write
- confidence: sure

## PlotView can delete its chart and ignore subsequent data props
- where: packages/plot/src/PlotView.tsx:30 (FEATURES)
- scenario: Focus an editable PlotView, select all and press Delete. The general editing preset deletes the plot root. The view neither reports a new spec nor redraws when its parent supplies fresh data, because the prop synchronizer returns early without a root. Chart edits exposed by the view should preserve its ability to display the supplied chart.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: general scene mutation shortcuts enabled for a derived chart scene
- confidence: sure

## Bold chart titles are measured using regular font metrics
- where: packages/plot/src/chartTitle.ts:17 (chartTitle)
- scenario: Register regular and bold variants with different advances and render a chart title in that family. The title's text box is sized from regular advances and drawn with weight 700. The title can exceed its box, and its editing overlay uses that undersized box. The title needs measurements for the face it draws with.
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/text.ts, packages/plot/src/measure.ts, packages/plot/src/theme.ts
- size: design
- cause: measurement font lacks the drawn weight
- confidence: sure

## Clearing a required title returns an object that violates the caller's type
- where: packages/plot/src/chartTitle.ts:29 (withTitle)
- scenario: Call the exported helper as `withTitle({ title: 'Sales', id: 1 }, '').title.toUpperCase()`. TypeScript accepts the call because the generic promises the same required-title type, but the helper removes the field and the call throws. The return type should reflect that clearing may remove the title.
- evidence: read
- severity: low
- fix:
- size: design
- cause: assertion narrows a modified object back to its input type
- confidence: sure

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

<!-- done: 11 findings, files read: 12 -->
