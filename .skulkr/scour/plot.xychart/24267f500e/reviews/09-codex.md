## Moving a timeline section can strand an unnamed section
- where: packages/plot/src/timeline/structure.ts:33 (moveTimelineSection)
- scenario: Move a timeline's initial unnamed section containing January below its named Launch section using the Sections table. January becomes an unnamed run after Launch, which is only supported in the first position. Exporting to Mermaid merges January into Launch, so reimporting loses the section boundary.
- evidence: read
- severity: medium
- fix: packages/plot/src/timeline/schema.ts
- size: function
- cause: section reorder ignores the unnamed-first invariant
- confidence: sure

## Clearing an already empty timeline event leaves its row in place
- where: packages/plot/src/timeline/edit.ts:62 (setTimelineEvent)
- scenario: Insert an event using insertTimelineEvent with an empty string, then set that event's table cell to an empty string. The equality check returns the original chart, although the documented empty edit removes the event.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality check precedes removal
- confidence: sure

## Adding a data row to an empty XY chart silently adds nothing
- where: packages/plot/src/xychart/structure.ts:45 (insertXyRow)
- scenario: In the Data table of an XY chart with no series and no categories, click Add row. The insert returns a new object with an empty series list and no category axis, so the row count stays zero. Adding a series afterward also gives it zero rows.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/schema.ts, packages/plot/src/xychart/edit.ts, packages/plot/src/xychart/types.ts
- size: design
- cause: row count exists only in series lengths or category labels
- confidence: sure

## Switching to a numeric X axis drops rows that have only categories
- where: packages/plot/src/xychart/structure.ts:114 (setXyXKind)
- scenario: Start with Jan, Feb and Mar categories and one series containing only January's value. Switch the X axis to Range. The new range ends at 3 but the Data table now has one row, and the only value is centered at 1.5 instead of the first of three slots at 0.5.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/edit.ts, packages/plot/src/xychart/compile.ts, packages/plot/src/xychart/types.ts
- size: design
- cause: range conversion saves the row count as an endpoint only
- confidence: sure

## A sideways drag on a vertical XY point can change its value
- where: packages/plot/src/xychart/editor.ts:37 (xyEditor.drag)
- scenario: A vertical line chart has a value of 1.23 on a 0–10 axis. Drag its handle sideways with no Y movement, or return to the original Y before releasing. The value is snapped to 1.2 with the default tick step of 2, despite the handle ending at its original position along the value axis. The radar editor likewise changes an off-grid value when a drag returns to the original position on its spoke.
- evidence: read
- severity: medium
- fix: packages/plot/src/radar/editor.ts
- size: function
- cause: drag snaps the absolute coordinate even at the original value position
- confidence: sure

## A dragged line point past a fitted endpoint disappears from the XY summary
- where: packages/plot/src/xychart/summary.ts:197 (xySummary)
- scenario: In a dense chart with a line series containing one value, drag that point past the fitted maximum while the plot holds the press domain. Full rendering pins the point to the maximum, but the summary clips the single-point run away and emits no commands for the series. A dense line with a missing row on either side of the dragged point has the same isolated-point problem.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/compile.ts
- size: function
- cause: summary clips the line without applying the held-end point rule
- confidence: sure

## A Sankey self-loop can be completely hidden under its node
- where: packages/plot/src/sankey/layout.ts:175 (ribbons)
- scenario: Draw a Sankey with the single link A → A of value 1. Both ends use the same vertical span, and the ribbon spans from the right side of A to its left side. The ribbon is a rectangle with the node's footprint and is painted before the opaque bar, so there is no visible flow or exposed ribbon to select.
- evidence: read
- severity: medium
- fix: packages/plot/src/sankey/compile.ts, packages/plot/src/marks/paths.ts
- size: design
- cause: self-loop geometry uses opposite edges of the same node
- confidence: sure

## Timeline spine reverses and misses its dots in a narrow chart
- where: packages/plot/src/timeline/compile.ts:103 (compileTimeline)
- scenario: Resize a timeline with a period to less than twice the chart padding. Period slots use the clamped positive width and land just right of PAD, but the timeline rule ends at width minus PAD, to the left of PAD. The period dot lies outside the rule.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rule uses the unclamped horizontal extent
- confidence: sure

## Clearing an event cell removes its row without remapping the remaining row IDs
- where: packages/plot/src/timeline/schema.ts:48 (timelineSchema)
- scenario: Clear Start in a period's Events table containing Start and Finish. The edit deletes Start, but the column describes a normal cell update. PlotTableView keeps row IDs by position and truncates the last ID, so Finish inherits Start's row identity and the row that actually survived loses its identity.
- evidence: read
- severity: low
- fix: packages/plot/src/editing/schemaTypes.ts, packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx
- size: design
- cause: schema cannot describe a cell edit that removes its row only for some values
- confidence: sure

## Plot series bypass the theme's declared categorical color order
- where: packages/plot/src/theme.ts:26 (plotThemeFrom)
- scenario: A host draws matching categories in a plot and a companion legend using the resolved theme's swatch ramp. Category zero is sky in the plot and fuchsia in the legend, and later categories disagree as well. The theme manifest explicitly prescribes its sequence so early categories use well-separated hues.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: plot maintains a different order for the same theme swatches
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
<!-- done: 10 findings, files read: 28 -->
