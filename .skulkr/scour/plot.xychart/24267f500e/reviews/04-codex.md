## Sankey self-links disappear into their own node
- where: packages/plot/src/sankey/layout.ts:175 (ribbons)
- scenario: Enter a link from A to A with value 5 in the links table. The ribbon runs from A's right edge to its left edge at the same height on both sides, so it sits under the opaque node bar and the self-flow has no visible ribbon.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: self-links use ordinary ribbon endpoints
- confidence: sure

## Clearing an event in the timeline table silently keeps the old text
- where: packages/plot/src/timeline/schema.ts:46 (event text setter)
- scenario: Clear an existing event title in the Events table. The setter returns the original data, whereas clearing the same event in place removes it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty text skipped before shared setter
- confidence: sure

## Timeline event stacks extend beyond the supplied chart height
- where: packages/plot/src/timeline/compile.ts:53 (compileTimeline)
- scenario: Give a 160px-tall timeline a named section and four events in one period. The boxes use fixed row heights and gaps, so the later events extend beyond the chart while its section band ends at the bottom padding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event layout ignores vertical budget
- confidence: sure

## Narrow timeline section headers spill into neighboring columns
- where: packages/plot/src/timeline/compile.ts:64 (compileTimeline)
- scenario: Render 60 periods across a 360px timeline with several one-period named sections. A column is under 6px wide, so the two 4px insets reverse the header endpoints. spanMark normalizes the reversed endpoints into a rectangle that can extend beyond the section. At the same widths the period boxes can sit off-center from their dots and labels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed insets exceed available column width
- confidence: sure

## Dragging a radar point to the rim can make its handle disappear
- where: packages/plot/src/radar/editor.ts:24 (radarEditor.drag)
- scenario: Set the domain to 0 through 10.12, then drag a visible point to the rim. The scale clamps the raw value to 10.12, then the 0.2 rounding grid produces 10.2. The editor saves 10.2 and compilation omits that point beyond the fixed rim.
- evidence: read
- severity: medium
- fix: packages/plot/src/radar/edit.ts
- size: function
- cause: rounding after domain clamp
- confidence: sure

## XY row insertion silently vanishes in a chart with no series or categories
- where: packages/plot/src/xychart/structure.ts:32 (eachRow)
- scenario: Delete the only series of a default numbered chart, then insert a row in the Data table. The insertion constructs a row order but updates neither categories nor a series, so the row count stays zero and the new row cannot be edited.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/schema.ts
- size: design
- cause: row existence depends on series lengths or explicit categories
- confidence: sure

## Switching to a numeric axis deletes category-only rows
- where: packages/plot/src/xychart/structure.ts:111 (setXyXKind)
- scenario: Give a chart five category labels and three series values. Switch the X axis to range in the schema. The new bounds are 0 and 5, but only three rows remain because the category array was the only record of the last two. Switching back yields only three numbered categories.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/edit.ts, packages/plot/src/xychart/compile.ts
- size: design
- cause: range conversion discards the row count
- confidence: sure

## XY table displays missing series values as actual zeros
- where: packages/plot/src/xychart/schema.ts:41 (valueColumn)
- scenario: Show two series of lengths two and four. Rows three and four of the first series display 0 in the table even though no corresponding points exist. Editing row four materializes the preceding missing slot as NaN through setXyValue, so that slot now returns NaN from the table getter despite being the same missing observation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing observations lack a consistent cell representation
- confidence: sure

## XY summaries can draw across the category axis labels
- where: packages/plot/src/xychart/summary.ts:86 (xySummary)
- scenario: Use a horizontal bar chart whose first plot slot lies just below the plot top, then zoom out until its bin spans the top edge. For a plot top at 12 and a first slot at 14 with 16-unit bins, its summary bar starts at 0 and draws above the plot. Full bars remain inside the plot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: category bins have unbounded endpoints
- confidence: sure

## XY line summaries erase visible crossings when both samples are outside fixed bounds
- where: packages/plot/src/xychart/summary.ts:101 (xySummary)
- scenario: Use a fixed value domain of 0 through 10 and a dense line alternating between -5 and 15. The full compilation clips each segment and visibly traverses the plot. At aggregate zoom every sample is excluded before binning, so the series vanishes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: summary culls samples without clipping the segments between them
- confidence: sure

## A single flat line bin produces no visible summary
- where: packages/plot/src/xychart/summary.ts:48 (meanPath)
- scenario: Zoom a dense constant-value line out until its slots fall in one bin. Its range band has zero height and the mean path contains only a move, so the visible full-resolution line disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: singleton mean path has no drawable segment
- confidence: sure

## XY lines draw through missing observations created by the row editor
- where: packages/plot/src/xychart/compile.ts:158 (seriesMarks)
- scenario: Start with a three-category chart whose line has only its first value. Enter a value in its third row. setXyValue explicitly leaves the middle observation missing as NaN, but the compiler filters it out and joins rows one and three with a continuous line, visually supplying a trend through the missing observation.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/summary.ts
- size: function
- cause: filtering missing samples before constructing line runs
- confidence: sure

## Sankey parallel flow labels overlap in an ordinary chart
- where: packages/plot/src/sankey/compile.ts:44 (compileSankey)
- scenario: In a 300px-tall chart, add three links A to B with weights 100, 1 and 2. The two small parallel ribbons are stacked with centers only about 4px apart. Their full-height text labels use the same horizontal midpoint and overlap, so the two amounts are hard to read or select independently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: midpoint labels have no collision handling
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
<!-- done: 13 findings, files read: 26 -->
