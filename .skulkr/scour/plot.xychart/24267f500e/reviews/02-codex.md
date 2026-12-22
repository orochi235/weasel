## Timeline boxes drift off their slots as columns narrow
- where: packages/plot/src/timeline/compile.ts:47 (compileTimeline)
- scenario: Fit enough periods into the box that each column is 4 px wide. The period and event boxes start 4 px after the column edge, with width 1 px, while their labels and stems stay centered at 2 px. The selectable period box lands in the next column. Section headers shorter than 8 px also reverse endpoints and expand outside their run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed horizontal inset exceeds slot width
- confidence: sure

## A named empty timeline section reserves an invisible header row
- where: packages/plot/src/timeline/compile.ts:35 (compileTimeline)
- scenario: Remove the last period of the only named section through the table while another section still has periods and no name. The named section draws no header, yet the surviving periods and their events remain pushed down by a header row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: header reservation includes empty sections
- confidence: sure

## Clearing a timeline event in the table keeps the old text
- where: packages/plot/src/timeline/schema.ts:48 (timelineSchema event setter)
- scenario: Submit an empty string for an existing event. The table silently keeps the old text while the same edit to the canvas label removes the event through setTimelineEvent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: table setter filters out the removal input
- confidence: sure

## A radar drag can store a value beyond an explicit rim
- where: packages/plot/src/radar/editor.ts:23 (radarEditor.drag)
- scenario: Set a rim value that is off the drag grid, such as 9.99 on a roughly 0–10 scale, and drag a point past the rim. The projection clamps to the rim before radarValueAt rounds it to 10, and setRadarValue stores the out-of-range value. The drag should stop at the configured rim value.
- evidence: read
- severity: medium
- fix: packages/plot/src/radar/edit.ts
- size: function
- cause: quantization after endpoint clamping
- confidence: likely

## Inserting a row into a chart with no series can silently do nothing
- where: packages/plot/src/xychart/structure.ts:28 (eachRow)
- scenario: Remove the last series from an implicitly numbered chart, then use Add row. The row order grows, but there are no series to store the new row and the early return leaves categories absent. The table still has zero rows, so its Add operation has no visible effect.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: no row storage without series or explicit labels
- confidence: sure

## The XY data table presents missing values as zero or NaN
- where: packages/plot/src/xychart/schema.ts:41 (valueColumn)
- scenario: With a one-value series beside a three-value series, row 2 of the shorter series reads as 0. Set its row 3 to 9 and the same missing row 2 now reads as NaN, because setXyValue pads it. The chart draws no point for the cell in either case, so the table should represent the same missing value consistently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nullish fallback conflates absent cells with zero and passes gap sentinels through
- confidence: sure

## A line connects across missing rows created by chart edits
- where: packages/plot/src/xychart/compile.ts:158 (seriesMarks)
- scenario: Set row 3 of a one-value line series while a second series supplies three rows. setXyValue inserts a missing row 2 and the compiler filters it out before creating the polyline, drawing a segment through the missing category. The gap should break the line.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/summary.ts
- size: function
- cause: missing samples are removed before assembling line runs
- confidence: sure

## The zoomed-out line can disappear even though it crosses the visible plot
- where: packages/plot/src/xychart/summary.ts:101 (xySummary)
- scenario: Set the value domain to 0–10 and use a dense line alternating between -5 and 15. Full compilation clips each segment into the plot and shows its visible reach. The aggregate discards every sample and returns nothing for the series.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sample filtering substitutes for line clipping
- confidence: sure

## Summary bins paint into the chart margins
- where: packages/plot/src/xychart/summary.ts:82 (xySummary)
- scenario: Zoom out until the bin exceeds the width of a bar chart. The data slots land in one bin beginning at zero and the summary fills the entire bin, even though the plot starts after the left axis and ends before the right margin. Full detail keeps the bars inside the plot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bin boundaries are not clipped to the category range
- confidence: sure

## A line summary with one populated bin has no visible mean for a constant series
- where: packages/plot/src/xychart/summary.ts:48 (meanPath)
- scenario: Zoom a dense constant line out until its slots share one bin. Its reach polygon has zero area and the mean path contains only moveTo, so the line disappears. The single bin should still show the constant value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one-bin mean creates no drawable segment
- confidence: sure

## The summary mean includes bar heights that the full chart clips away
- where: packages/plot/src/xychart/summary.ts:98 (xySummary)
- scenario: A bin contains bars of 0 and 100 on a 0–10 value axis. Full detail shows heights of 0 and 10, whose mean height is 5. The solid summary bar instead reaches 10 because it clamps the raw mean of 50.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bar clipping happens after aggregation
- confidence: sure

## Equal explicit XY value bounds silently move the configured upper bound
- where: packages/plot/src/xychart/compile.ts:67 (xyValueDomain)
- scenario: Enter 10 in both value-bound fields. The fields still report 10 and 10, while the axis and drag editor use 10–11 and allow a value of 11. Equal explicit ends need a consistent validation or domain policy.
- evidence: read
- severity: low
- fix: packages/plot/src/xychart/schema.ts, packages/plot/src/xychart/structure.ts
- size: design
- cause: degenerate-domain fallback overrides an explicit endpoint
- confidence: sure

## Switching from category labels to a numeric axis can delete empty rows
- where: packages/plot/src/xychart/structure.ts:107 (setXyXKind)
- scenario: Start with three labeled categories and one series containing only the first row. Switch the X axis to range in the inspector. The row count drops from three to one and the surviving mark is recentered in the middle of the numeric range. The two missing values should retain their places as rows.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/edit.ts, packages/plot/src/xychart/compile.ts, packages/plot/src/xychart/types.ts
- size: design
- cause: conversion discards the only representation of trailing rows
- confidence: sure

## Sankey endpoint labels overprint each other in an ordinary two-column chart
- where: packages/plot/src/sankey/compile.ts:19 (nodeLabels)
- scenario: Fit a single flow into a chart with 130 px of inner width and use two ordinary names that measure 70 px each. The endpoint nodes have the same center y, and both labels extend into the gap from opposite sides. With 12 px node widths and 6 px label gaps, the labels overlap by 46 px, making both names hard to read.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inward label placement ignores measured widths
- confidence: sure

## Binning two distant samples allocates storage for every empty bin
- where: packages/plot/src/xychart/bins.ts:34 (binXySeries)
- scenario: A host uses xyScales with a one-day category range expressed in milliseconds and asks the exported binXySeries for millisecond bins over two samples. Their slot centers are 43.2 million bins apart. The function allocates and scans that span even though it has only two populated bins, and the returned subarray views retain the oversized buffers. Sparse samples should cost storage proportional to occupied bins.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dense allocation across a sparse coordinate span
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
packages/plot/src/xychart/schema.ts
packages/plot/src/xychart/structure.ts
packages/plot/src/xychart/summary.ts
packages/plot/src/xychart/types.ts

<!-- done: 15 findings, files read: 26 -->
