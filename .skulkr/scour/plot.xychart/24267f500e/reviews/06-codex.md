## Radar settings silently substitute a different rim value when bounds match
- where: packages/plot/src/radar/schema.ts:17 (bound)
- scenario: Enter 5 for Center value and then 5 for Rim value. The settings show 5 for both, but radarDomain silently uses [5, 6] and draws the rim at 6. The schema should reject coincident explicit bounds or expose the effective bound.
- evidence: read
- severity: low
- fix: packages/plot/src/radar/structure.ts
- size: function
- cause: schema accepts coincident explicit bounds
- confidence: sure

## Sankey collision filtering retains labels that run outside the chart
- where: packages/plot/src/sankey/compile.ts:54 (compileSankey)
- scenario: In a 200 px chart, create a two-node link starting at "North American wholesale distribution". The source label begins 30 px from the left edge and can extend beyond the right edge. With no title or overlapping earlier label, the collision pass retains it at full width. The label should fit within the chart or have an explicit overflow treatment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label placement checks overlap without checking available width
- confidence: sure

## Timeline labels overlap adjacent periods on narrow timelines
- where: packages/plot/src/timeline/compile.ts:79 (compileTimeline)
- scenario: In a 300 px wide timeline with five periods, give adjacent periods labels such as "Implementation complete" and "Customer acceptance". Their centered text extends beyond the period boxes and overlaps. Height-based scaling leaves the font unchanged when there is ample height. Each label should fit its available horizontal space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text sizing ignores column width
- confidence: sure

## The timeline schema cannot restore an unnamed section
- where: packages/plot/src/timeline/schema.ts:22 (timelineSchema)
- scenario: Start with an unnamed first section, enter a name in its Section cell, then clear it. The schema sends an empty string to a setter that ignores it, leaving the header visible. This field should represent both the named and unnamed states supported by TimelineSection.
- evidence: read
- severity: low
- fix: packages/plot/src/timeline/edit.ts
- size: function
- cause: optional model field has no clearing operation
- confidence: sure

## Inserting an XY row can silently leave the row count unchanged
- where: packages/plot/src/xychart/structure.ts:32 (eachRow)
- scenario: Delete the last series from a chart with the default numbered X axis, then use the Data table's row insertion operation. No series receives the new value and no band label is stored, so the Data table still has zero rows. The operation should add a row or be unavailable when a row cannot be represented.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/schema.ts
- size: function
- cause: row existence depends on data that insertion does not create
- confidence: sure

## Equal numeric X bounds leave spread-out marks on a constant axis
- where: packages/plot/src/xychart/compile.ts:84 (categoryAxis)
- scenario: On a range chart with three bars, enter 10 for both X from and X to. The numeric scale maps 10 to the midpoint, while the bars still occupy three distinct positions across the chart. The range editor should reject coincident bounds or the mark positions should agree with the constant scale.
- evidence: read
- severity: low
- fix: packages/plot/src/xychart/schema.ts, packages/plot/src/xychart/structure.ts
- size: function
- cause: slot positions bypass the numeric scale
- confidence: sure

## XY data cells can fill a missing value but cannot clear an existing one
- where: packages/plot/src/xychart/schema.ts:42 (valueColumn)
- scenario: In a line series, fill a blank interior cell, then clear the cell. Missing values are supported and displayed as blank by the getter, but the setter ignores undefined and preserves the entered value. The line stays connected where clearing the cell should restore a gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: value setter handles finite numbers only
- confidence: sure

## A summarized line reconnects pieces separated by value-axis clipping
- where: packages/plot/src/xychart/summary.ts:116 (binClippedLine)
- scenario: Plot three equally spaced values [5, 10.1, 5] with explicit Y bounds 0 and 10. The full trace exits and reenters the plot around the middle point. At a zoom where the exit and reentry land in the same or adjacent bins, both clipped pieces are pooled and the summary draws across the gap. The summary should preserve the split already returned by clippedXyLine.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separate clipped runs share one bin sequence
- confidence: sure

## Synthetic bin-edge samples change the displayed mean of a line
- where: packages/plot/src/xychart/summary.ts:129 (binClippedLine)
- scenario: Two visible line samples valued 0 and 10 straddle a bin edge halfway between them, with one original sample in each bin. The crossing at 5 is counted as an extra observation in both bins, so their means become 2.5 and 7.5 instead of 0 and 10. Boundary intersections should extend the visible reach without changing the mean of the samples already in each bin.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/bins.ts
- size: function
- cause: reach samples also count toward the mean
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

<!-- done: 9 findings, files read: 27 -->
