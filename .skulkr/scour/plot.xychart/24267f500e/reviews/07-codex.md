## A Sankey self-flow is completely hidden by its node
- where: packages/plot/src/sankey/layout.ts:175 (ribbons)
- scenario: In the Links table, set both endpoints of a positive flow to the same node, as in Open → Open. Both ribbon spans occupy the same vertical interval and the curve stays between the left and right edges of the node. compileSankey draws the opaque node over the entire ribbon, hiding the flow it accepted.
- evidence: read
- severity: medium
- fix: packages/plot/src/sankey/compile.ts
- size: design
- cause: self-flow uses the inter-node ribbon geometry
- confidence: sure

## Reordering timeline sections can put a headingless section after a named one
- where: packages/plot/src/timeline/structure.ts:33 (moveTimelineSection)
- scenario: Start with an unnamed first section containing Intro and a named second section containing Launch. Move the named section to the top in the Sections table. Intro now occupies a later unnamed section despite the first-only rule documented on TimelineSection and enforced when clearing a name. Mermaid export folds Intro into the preceding named section, changing its grouping.
- evidence: read
- severity: medium
- fix: packages/plot/src/timeline/schema.ts
- size: function
- cause: section reorder ignores the heading requirement
- confidence: sure

## Inserting a timeline section before the headingless introduction breaks the section invariant
- where: packages/plot/src/timeline/structure.ts:20 (insertTimelineSection)
- scenario: Insert a section before the unnamed first section of a timeline. The default insertion creates a named heading first and shifts the introduction to index 1 with no heading. Only the first section may omit its heading.
- evidence: read
- severity: medium
- fix: packages/plot/src/timeline/schema.ts
- size: function
- cause: insertion ignores the leading section's special role
- confidence: sure

## Adding a data row to an xychart with no series can silently do nothing
- where: packages/plot/src/xychart/structure.ts:32 (eachRow)
- scenario: Delete the only series from a chart with automatic categories, then add a row in the Data table. The operation inserts an index into its temporary row order but there are no series to store it and the axis is left implicit. The table still has zero rows, so the new row cannot be edited.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/edit.ts, packages/plot/src/xychart/types.ts
- size: design
- cause: row existence depends entirely on other collections
- confidence: sure

## Switching a chart with category-only rows to a range drops those rows
- where: packages/plot/src/xychart/structure.ts:114 (setXyXKind)
- scenario: Give the band axis four labels and the only line series two values, then select a range axis. The new range ends at 4 but the Data table immediately shrinks from four rows to two and the two remaining points are redistributed across the entire range. Switching axes should discard the category names while retaining the empty rows.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/edit.ts, packages/plot/src/xychart/compile.ts
- size: design
- cause: converting the axis discards the only storage for trailing rows
- confidence: sure

## Radar ID edits reject hyphenated IDs that the Mermaid importer accepts
- where: packages/plot/src/radar/schema.ts:32 (named)
- scenario: Import a radar with an axis named north-west, then edit its ID to south-west in the Axes table. The table silently keeps north-west. The Mermaid reader and writer both accept south-west as an ID, and the same edit through setRadarAxisId throws. The Curves table has the same mismatch.
- evidence: read
- severity: medium
- fix: packages/plot/src/radar/structure.ts
- size: line
- cause: editor and interchange use different ID grammars
- confidence: sure

## Successive radar axis moves can leave padding that later becomes a new zero point
- where: packages/plot/src/radar/structure.ts:15 (movedValues)
- scenario: With three axes and a short curve holding [10], move the first axis to the end and then move it back. The curve becomes [10, NaN, NaN] because padding from the first move survives the second. Inserting an axis at index 2 now inserts a visible zero on this curve, whereas the same insertion without the two moves leaves the curve short and draws no point there.
- evidence: read
- severity: low
- size: function
- cause: a move drops undefined padding but retains padding previously encoded as NaN
- confidence: sure

## Snapping can pull a radar drag past the fitted rim back inside it
- where: packages/plot/src/valueSnap.ts:16 (snapToDomain)
- scenario: Drag a radar point outward from a fitted rim of 9.81 on an axis with a 0.2 snap increment. Just outside the rim, where the projected value is 9.82, the result is 9.8, so the chart can shrink on commit after the outward drag. The open-rim edit promises a value beyond the old rim when the pointer is beyond it.
- evidence: read
- severity: low
- size: function
- cause: rounding can cross the open domain boundary
- confidence: sure

## A summarized chart loses a lone line point dragged past a fitted limit
- where: packages/plot/src/xychart/summary.ts:197 (xySummary)
- scenario: Zoom a dense chart with several series out far enough to use the aggregate display. One line series has a finite sample isolated by blank cells. Drag its point past the fitted maximum. The full preview puts that isolated point on the plot edge while the axis is held, but the summary clips away the only point of its series and emits no command for it. The mark therefore drops out of the aggregate preview.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/compile.ts, packages/plot/src/xychart/geometry.ts
- size: function
- cause: summary clips raw line geometry and skips the full renderer's held-point placement
- confidence: sure

## Dense Sankey columns overlap and cover the flows between them
- where: packages/plot/src/sankey/layout.ts:143 (sankeyLayout)
- scenario: Compile a 280 px wide Sankey with a chain of 24 equal-flow stages. The 256 px plot places consecutive 12 px bars roughly 10.6 px apart. Consecutive nodes overlap along their entire height, and each adjacent ribbon is wholly covered by those node bars. More columns should remain visually distinct or the layout should signal that the width cannot accommodate them.
- evidence: read
- severity: medium
- fix: packages/plot/src/sankey/compile.ts
- size: function
- cause: node width stays fixed as column spacing shrinks below it
- confidence: sure

## Timeline labels overlap on densely spaced periods
- where: packages/plot/src/timeline/compile.ts:72 (compileTimeline)
- scenario: Render 60 periods in a 360 px chart with ordinary repeated event names such as Release candidate. The period columns are 5.6 px wide and each event's text has less than 3 px to fit. fittedFont stops shrinking at 1 px while the name is still wider than the column. The labels spill over their boxes and overlap neighboring event labels on the same row.
- evidence: read
- severity: medium
- fix: packages/plot/src/marks/text.ts
- size: function
- cause: timeline fitting assumes every label can fit above the font size floor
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

<!-- done: 11 findings, files read: 28 -->
