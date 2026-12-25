## Timeline labels overlap adjacent periods on narrow charts
- where: packages/plot/src/timeline/compile.ts:79 (compileTimeline)
- scenario: Put two ordinary long period labels in a 240 px chart with few events. The period centers are less than 120 px apart, but the labels keep their full measured widths and overlap each other. Event and section labels have the same problem. Text should fit or be truncated within its available column or section span.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text sizing considers height only
- confidence: sure

## Sankey self-flows disappear behind their node
- where: packages/plot/src/sankey/layout.ts:175 (ribbons)
- scenario: Enter a link "Rework → Rework" with value 5 in the links table. The single node has matching incoming and outgoing spans occupying its full height. The ribbon runs straight back from its right edge to its left edge entirely inside the rectangle, which compileSankey paints over it. The flow should be visible as a loop or rejected by the editor.
- evidence: read
- severity: medium
- fix: packages/plot/src/sankey/compile.ts, packages/plot/src/marks/paths.ts
- size: design
- cause: same-node links use opposite faces of the same bar
- confidence: sure

## Sankey node labels can extend past the chart
- where: packages/plot/src/sankey/compile.ts:20 (nodeLabels)
- scenario: In a 240 px chart with one link, give its source a name whose measured text is 260 px wide. The source label starts just to the right of the source bar and extends past the chart edge even when there are no other labels to collide with. The label placement should fit the available chart width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label collision filtering checks other labels only
- confidence: sure

## Inserting a row on a chart without series can leave the row count unchanged
- where: packages/plot/src/xychart/structure.ts:30 (eachRow)
- scenario: Remove the only series from a default numbered chart and use the Data table's insert action at row 0. There is no series to receive the zero and no stored category to trigger writing the labels, so the table still has zero rows. The insert should create a row or the table should make insertion unavailable in that state.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/schema.ts
- size: design
- cause: the row collection has no storage independent of series and explicit categories
- confidence: sure

## Switching a category-only chart to a numeric axis deletes all its data rows
- where: packages/plot/src/xychart/structure.ts:112 (setXyXKind)
- scenario: Start with categories Jan, Feb and Mar, remove the only series, then switch the X axis to Range. The setter uses the three rows for the range endpoint but drops their only backing storage. The Data table goes from three rows to zero, and adding a series now creates zero values instead of three.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/edit.ts, packages/plot/src/xychart/types.ts
- size: design
- cause: range axes discard the only source of row count
- confidence: sure

## Zoomed-out line summaries draw across portions clipped from the full line
- where: packages/plot/src/xychart/summary.ts:116 (binClippedLine)
- scenario: Chart a line with values [2, 20, 2] on a 0–10 axis, using a summary bin spanning all three slots. The detailed line has two disconnected visible pieces. The summary puts both pieces into one bin and draws a continuous mean across the bin, including the middle where the line is entirely outside the domain. Adjacent bins can also connect the two pieces.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clipped fragments pooled into a single bin set
- confidence: sure

## Line points at an explicit value bound spill across the plot edge
- where: packages/plot/src/xychart/compile.ts:211 (seriesMarks)
- scenario: With Y fixed at 0–10, a line point with value 10 is centered on the top edge and its 3.5 px radius draws outside the plot, while the line is clipped at the edge. A point at the lower bound similarly spills into the category-axis area. The point's visible geometry should respect the plot boundary.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/boxes.ts
- size: function
- cause: the domain check clips point centers only
- confidence: sure

## A row label passed to numeric-axis insertion is silently discarded
- where: packages/plot/src/xychart/structure.ts:31 (eachRow)
- scenario: Call insertXyRow on a chart with a numeric X axis, passing the same explicit label argument used by callers for categorical charts. The series gains the row, but the early range-axis return discards the requested label. The call shape should distinguish numbered insertion from insertion with a name.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the insertion signature accepts labels for both axis kinds
- confidence: sure

## Files read

packages/plot/src/radar/editor.ts
packages/plot/src/radar/schema.ts
packages/plot/src/radar/structure.ts
packages/plot/src/radar/types.ts
packages/plot/src/sankey/compile.ts
packages/plot/src/sankey/edit.ts
packages/plot/src/sankey/editor.ts
packages/plot/src/sankey/layout.ts
packages/plot/src/sankey/schema.ts
packages/plot/src/sankey/structure.ts
packages/plot/src/sankey/types.ts
packages/plot/src/theme.ts
packages/plot/src/timeline/compile.ts
packages/plot/src/timeline/edit.ts
packages/plot/src/timeline/editor.ts
packages/plot/src/timeline/schema.ts
packages/plot/src/timeline/structure.ts
packages/plot/src/timeline/types.ts
packages/plot/src/xychart/bins.ts
packages/plot/src/xychart/compile.ts
packages/plot/src/xychart/edit.ts
packages/plot/src/xychart/editor.ts
packages/plot/src/xychart/geometry.ts
packages/plot/src/xychart/schema.ts
packages/plot/src/xychart/structure.ts
packages/plot/src/xychart/summary.ts
packages/plot/src/xychart/types.ts
<!-- done: 8 findings, files read: 27 -->
