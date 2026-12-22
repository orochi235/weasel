## Narrow timeline columns put period boxes off their own centers
- where: packages/plot/src/timeline/compile.ts:45 (compileTimeline)
- scenario: A 200px timeline with 24 periods has columns narrower than the two 4px insets. The box starts 4px into each column and is forced to be at least 1px wide, while its text, dot and stem stay at the column center. The grab box and its label should share a center even for narrow columns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed inset with clamped width
- confidence: sure

## Timeline table and canvas disagree on clearing event text
- where: packages/plot/src/timeline/schema.ts:47 (timelineSchema)
- scenario: Clearing an existing event on the canvas deletes it via setTimelineEvent. Clearing the same event in the Events table bypasses that operation and silently retains the text.
- evidence: read
- severity: low
- fix:
- size: line
- cause: schema discards empty edits
- confidence: sure

## Empty named timeline sections reserve space for invisible headers
- where: packages/plot/src/timeline/compile.ts:35 (compileTimeline)
- scenario: In a timeline with an unnamed run and a named section, remove the named section's last period through the periods table. The compiler skips the empty section's header but still pushes every visible period and event down by a header row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: header reservation counts empty sections
- confidence: sure

## Adding a data row to a chart with no series can silently do nothing
- where: packages/plot/src/xychart/structure.ts:42 (insertXyRow)
- scenario: Remove the last series from a chart with default numbered rows, then use the Data table's insert action at row 0. There is neither a series nor an explicit category array to carry the new row, so the chart still has zero rows. A range chart has the same issue after removing its last series.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/schema.ts
- size: design
- cause: rows have no independent representation
- confidence: sure

## Inserting a row drops its supplied category label on a numbered chart
- where: packages/plot/src/xychart/structure.ts:42 (insertXyRow)
- scenario: Insert a row labeled "April" into a chart with a series and default numbered categories. The row is added but the label is discarded by eachRow because the axis carried no explicit labels before insertion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: existing labels gate explicit new labels
- confidence: sure

## The data table reports absent measurements as zero or NaN
- where: packages/plot/src/xychart/schema.ts:41 (valueColumn)
- scenario: With series [5] and [2, 3, 4], the first series' third cell reads as 0 while the chart draws no mark for it. Set that cell to 8 and setXyValue leaves the second cell missing as NaN, which the getter now returns as NaN instead of 0. Both cell states represent the same absent measurement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: getter exposes inconsistent missing-value sentinels
- confidence: sure

## Line summaries lose visible crossings at fixed value bounds
- where: packages/plot/src/xychart/summary.ts:101 (xySummary)
- scenario: A line alternates 0 and 20 under fixed value bounds 5 and 15. The full compiler clips each segment to the plotting area and draws its visible middle. The summary rejects every sample and draws nothing when the chart is zoomed out.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: filters samples before accounting for clipped segments
- confidence: sure

## A constant line can vanish when its summary fits in one bin
- where: packages/plot/src/xychart/summary.ts:45 (meanPath)
- scenario: Zoom out until a constant series lies in one bin. The reach polygon has zero area because min equals max and the mean path contains only a move, so the visible full line and points disappear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single-bin path has no drawable segment
- confidence: sure

## Summary bars extend past the category plot edges
- where: packages/plot/src/xychart/summary.ts:97 (xySummary)
- scenario: A zoom level gives a 64-unit bin, with the first category slot at x=50 and the plot beginning at x=48. A single bar series fills that bin from x=0 through x=64, painting over the value-axis label area. The full bars stay within the plot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full bin widths used without category clipping
- confidence: sure

## Off-scale bars skew the summary mean beyond their visible contribution
- where: packages/plot/src/xychart/summary.ts:98 (xySummary)
- scenario: Values 2 and 100 fall in one bin under a fixed 0–10 axis. The full bars have visible heights 2 and 10 in value units. The summary averages raw values first, then clips 51 to 10, drawing its solid bar at the maximum instead of the displayed mean of 6.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clamp applied after aggregation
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

<!-- done: 10 findings, files read: 26 -->
