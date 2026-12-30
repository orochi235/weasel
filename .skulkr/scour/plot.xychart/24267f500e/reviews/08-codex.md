## A Sankey self-link is painted entirely underneath its node
- where: packages/plot/src/sankey/layout.ts:175 (ribbons)
- scenario: Compile the single positive flow A → A. Both ends occupy the same vertical span, so the ribbon from the right edge to the left edge lies entirely inside A's box. compileSankey paints that opaque box on top of the ribbon. The positive flow needs a visible route outside the box.
- evidence: read
- severity: medium
- fix: packages/plot/src/sankey/compile.ts, packages/plot/src/marks/paths.ts
- size: design
- cause: self-links use ordinary opposite-face ribbon geometry
- confidence: sure

## Inserting or moving a timeline section can put the unnamed section after a heading
- where: packages/plot/src/timeline/structure.ts:20 (insertTimelineSection, moveTimelineSection)
- scenario: Import a Mermaid timeline with an unheaded Kickoff followed by a named Delivery section. Add a new section before Kickoff's section, or move Delivery ahead of it in the Sections table. The unnamed section is now later than index zero, violating the TimelineSection contract. Mermaid export warns and writes Kickoff into the preceding named section, changing its grouping on reimport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural edits bypass the first-section naming invariant
- confidence: sure

## Inserting an XY row does nothing when the chart has no series or labels
- where: packages/plot/src/xychart/structure.ts:32 (eachRow)
- scenario: In the Data table of an empty XY chart, choose Insert Row. insertXyRow constructs an order containing one new row, but eachRow writes it into neither a series nor the category axis. xyRows still returns zero and the inserted row cannot be edited.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/edit.ts, packages/plot/src/xychart/schema.ts
- size: design
- cause: row count inferred entirely from labels and series
- confidence: sure

## Switching an XY chart to a range axis drops rows with no values
- where: packages/plot/src/xychart/structure.ts:114 (setXyXKind)
- scenario: Start with categories Jan, Feb, Mar and a series holding only January and February. Switch the X axis to Range. The new domain is calculated for three rows, but the Data table shrinks to two and the two values are redistributed across two slots. The third row should stay available as a missing value under the range axis.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: category labels discarded without preserving their row count
- confidence: sure

## The summarized XY line loses a point dragged past a fitted end
- where: packages/plot/src/xychart/summary.ts:197 (xySummary)
- scenario: Render the held preview of a line series with one finite sample after dragging it past an automatic Y maximum. The full chart pins the point to the rim during preview, but xySummary clips the singleton away and draws no representation of it. A summary of the held preview should include the visible sample.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: summary clips line runs without accounting for pinned point marks
- confidence: sure

## A line that only touches the XY plot at one point is summarized as a full bin
- where: packages/plot/src/xychart/summary.ts:173 (binClippedLine)
- scenario: With Y from 0 to 10 and line values [20, 10, 20], the full line only touches the plot at the middle sample. The clipped piece has zero category extent. The summary drops that extent and draws a horizontal mean stroke across the bin, suggesting a visible stretch of line where the original only touches the boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipped tangencies treated as standalone one-sample runs
- confidence: sure

## Narrow Sankey charts can paint every ribbon under overlapping nodes
- where: packages/plot/src/sankey/layout.ts:143 (sankeyLayout)
- scenario: Lay out a chain of ten equal-flow nodes in a 120px-wide chart. The inner box is 96px wide, so columns are about 9.3px apart while every node is 12px wide. Adjacent nodes overlap, and their ribbons fall entirely inside that overlap and are covered when the nodes are painted. The layout needs to reserve visible space between successive columns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed node width independent of column spacing
- confidence: sure

## Moving a short radar curve's axis out and back makes later insertions create points past its end
- where: packages/plot/src/radar/structure.ts:14 (movedValues)
- scenario: Start with three axes and curve values [4]. Move the first axis to the end and back. The first move pads with NaN and the second leaves [4, NaN, NaN], even though the original short curve should be restored. Now insert an axis at index 2. insertRadarAxis sees an array of length 3 and adds a visible zero to a curve that originally ended before that axis.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trailing missing-value padding counted as curve reach on subsequent edits
- confidence: sure

## Timeline dots merge into a continuous band in dense charts
- where: packages/plot/src/timeline/compile.ts:105 (compileTimeline)
- scenario: Draw 30 short periods in a 200px-wide, 300px-high chart. Their centers are about 5.9px apart, but each dot is 8px wide because vertical scaling stays at 1. The dots overlap into a band and cover adjacent period hit areas. Dot size should respect column width as the period boxes do.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dot radius ignores column width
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
packages/plot/src/valueSnap.ts
packages/plot/src/xychart/bins.ts
packages/plot/src/xychart/compile.ts
packages/plot/src/xychart/edit.ts
packages/plot/src/xychart/editor.ts
packages/plot/src/xychart/geometry.ts
packages/plot/src/xychart/schema.ts
packages/plot/src/xychart/structure.ts
packages/plot/src/xychart/summary.ts
packages/plot/src/xychart/types.ts

<!-- done: 9 findings, files read: 28 -->
