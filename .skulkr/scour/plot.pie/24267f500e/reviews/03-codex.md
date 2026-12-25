## Redraw moves an interleaved annotation above marks it previously sat below
- where: packages/plot/src/plotScene.ts:135 (plotMarkOps)
- scenario: Insert an annotation child between a plot's background marks and its data marks so the data paints over the annotation. Edit the chart. Every replacement mark is inserted before the annotation, so the annotation now paints over the data.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotScene.ts
- size: design
- cause: redraw collapses all mark slots into one block
- confidence: sure

## Undo restores old marks even after an external chart replaces their spec
- where: packages/plot/src/plotViewSync.ts:74 (usePlotPropsSync)
- scenario: Edit a pie chart in PlotView, supply a different pie chart through props, then undo the earlier edit. The untracked replacement leaves the older history entry active, so undo can bring back the previous chart's spec and marks and report it through onChange, overwriting the externally supplied chart.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotViewSync.ts
- size: design
- cause: history remains attached to a replaced chart
- confidence: likely

## Axis space can keep dense plots out of aggregation
- where: packages/plot/src/plotShape.ts:41 (spacingOf)
- scenario: A 300 px wide chart with 100 categories and 120 px taken by padding and value-axis labels has slots about 1.8 px apart at unit device scale. The ladder receives 3 px and retains the individual marks past the 2 px cutoff.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotShape.ts, packages/plot/src/xychart/compile.ts
- size: function
- cause: spacing uses the outer box instead of the category scale
- confidence: sure

## Zooming out hides annotations inserted between data marks
- where: packages/plot/src/plotShape.ts:70 (keptChildren)
- scenario: Insert a text annotation between two data marks in a host scene built from plotSpecs. The annotation disappears at the aggregate rung, even if selected, because it falls inside the skipped interval and the selection exception accepts only series marks.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotShape.ts
- size: function
- cause: boundary scans assume a contiguous series block
- confidence: sure

## Right-edge quadrant points put their names outside the chart
- where: packages/plot/src/quadrant/compile.ts:113 (pointMarks)
- scenario: Drag a point named "Product A" to the right border of a standalone quadrant chart. The point clamps at the plot's edge, one chart padding from the canvas edge. The label starts a further radius plus gap to the right and gets clipped. The point's name should remain readable at the rightmost legal position.
- evidence: read
- severity: medium
- fix: packages/plot/src/quadrant/compile.ts
- size: function
- cause: point labels always grow rightward
- confidence: sure

## Long labels on vertical radar spokes can collapse the entire radar
- where: packages/plot/src/radar/compile.ts:154 (compileRadar)
- scenario: In a 360 px wide four-spoke radar without a legend, use 175 px wide labels at twelve and six o'clock and short labels on the other spokes. The compiler reserves the full 175 px on both sides and reduces the radius to 1 px, although the long labels are centered above and below the radar and fit across the box.
- evidence: read
- severity: medium
- fix: packages/plot/src/radar/compile.ts
- size: function
- cause: horizontal margins ignore spoke direction and text anchor
- confidence: sure

## Equal explicit radar bounds silently move the requested rim
- where: packages/plot/src/radar/compile.ts:41 (radarDomain)
- scenario: Set the center and rim both to 10. The range becomes 10 to 11, and the drag editor can set a value above the explicit max of 10. A degenerate explicit range needs a policy that preserves the rim or rejects the range.
- evidence: read
- severity: low
- fix: packages/plot/src/radar/compile.ts, packages/plot/src/radar/edit.ts
- size: design
- cause: automatic range widening rewrites an explicit bound
- confidence: sure

## Files read

packages/plot/src/pie/types.ts
packages/plot/src/plotData.ts
packages/plot/src/plotScene.ts
packages/plot/src/plotShape.ts
packages/plot/src/plotViewSync.ts
packages/plot/src/quadrant/compile.ts
packages/plot/src/quadrant/edit.ts
packages/plot/src/quadrant/editor.ts
packages/plot/src/quadrant/schema.ts
packages/plot/src/quadrant/structure.ts
packages/plot/src/quadrant/types.ts
packages/plot/src/radar/compile.ts
packages/plot/src/radar/edit.ts

<!-- done: 7 findings, files read: 13 -->
