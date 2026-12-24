## Resizing a PlotView can silently undo a chart edit
- where: packages/plot/src/PlotView.tsx:54 (Inner)
- scenario: Mount a bar chart with a fixed initial data object and omit the optional onChange callback. Drag a bar to commit a new value, then resize the PlotView while keeping the same data object. The drawing effect in usePlotPropsSync calls redraw with the old prop data because the size changed, so the bar snaps back to its original value. A drawing-only change should lay out the currently edited spec at the new size.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotViewSync.ts
- size: function
- cause: drawing invalidation reuses the incoming spec even when its identity has not changed
- confidence: sure

## A numeric endpoint label can be clipped by the right edge of a chart
- where: packages/plot/src/axes.ts:84 (axisMarks)
- scenario: Render a horizontal XY chart with a linear value axis from 0 to 1000000 and a PlotMeasure that returns eight pixels per character. The bottom axis centers its rightmost tick label at the range endpoint, which xyFrame places 12 pixels inside the canvas. A label such as 1000000 extends 28 pixels past that endpoint, leaving its trailing digits outside the canvas. The frame and axis should account for the label's overhang so the full value remains readable.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/compile.ts
- size: design
- cause: axis layout measures outward reach only and gives centered endpoint labels no along-axis allowance
- confidence: likely

## An axis without ticks still reserves tick and label spacing
- where: packages/plot/src/axes.ts:57 (axisRoom)
- scenario: Pass a band scale with an empty domain and no title, as when an XY chart initially has no categories or values. axisMarks emits only the rule, but axisRoom reports nine pixels for nonexistent ticks and label spacing, taking them from the plot. A title on an empty band scale similarly gets pushed away from the rule by phantom tick and label spacing.
- evidence: read
- severity: low
- fix: packages/plot/src/axes.ts
- size: function
- cause: tick and label offsets are unconditional
- confidence: sure

## withTitle returns a title type that the replacement can violate
- where: packages/plot/src/chartTitle.ts:33 (withTitle)
- scenario: A caller passes a chart typed as PieData & { title?: 'Sales' | 'Costs' } to withTitle with the user-entered text 'Revenue'. The optional string-literal union satisfies the generic constraint and the result retains that type, but its title is now 'Revenue'. A caller that uses the returned title to index a Sales/Costs lookup receives undefined despite the declared return type. The signature should widen the replaced title or reject types whose title cannot accept arbitrary edited text.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the return cast preserves a narrower title type after replacing its value
- confidence: sure

## Files read

packages/plot/src/PlotView.tsx
packages/plot/src/axes.ts
packages/plot/src/chartTitle.ts

<!-- done: 4 findings, files read: 3 -->
