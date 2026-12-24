## A long chart title is clipped at both sides of the canvas
- where: packages/plot/src/chartTitle.ts:18 (chartTitle)
- scenario: Give a 320px-wide PlotView the title "Monthly revenue by region and product category, January through December 2026". The title mark uses its full measured width and is centered at x=160, so its left and right ends fall outside the canvas. The title needs to fit the available width, with the chart starting below the resulting title box.
- evidence: read
- severity: medium
- size: function
- cause: title width is used for centering only
- confidence: sure

## Clearing an already empty title leaves the title field present
- where: packages/plot/src/chartTitle.ts:31 (withTitle)
- scenario: Load a chart whose spec has title equal to the empty string, then clear the title through the chart schema's titleField setter. The setter calls withTitle with an empty string, and the equality shortcut returns the original spec with its title field still present. Clearing should remove the field as documented, so the field getter reports undefined.
- evidence: read
- severity: low
- size: line
- cause: equality shortcut conflates absent and empty titles
- confidence: sure

## Title updates can violate the caller's declared title type
- where: packages/plot/src/chartTitle.ts:27 (withTitle)
- scenario: A chart template declared with an optional title of type 'Sales' can be passed to withTitle with the edited text 'Revenue'. The constraint accepts the optional string literal field, then the function returns a value typed as the template even though its title is now 'Revenue'. Code branching on the template's declared title values can receive a value outside them.
- evidence: read
- severity: low
- size: design
- cause: return preserves a title type the update can invalidate
- confidence: sure

## An untitled axis reserves tick and label space when it draws neither
- where: packages/plot/src/axes.ts:57 (axisRoom)
- scenario: An XY chart initially has no rows while waiting for data. Its category band scale has no ticks and, with no category axis title, axisMarks produces only a rule on the axis line. axisRoom still reports 9px of outward reach, which xyFrame subtracts from the plot area even though there are no marks reaching into that space.
- evidence: read
- severity: low
- size: line
- cause: unconditional tick and label gap allowance
- confidence: sure

## A category label near the end of an XY axis can run off the canvas
- where: packages/plot/src/axes.ts:83 (axisMarks)
- scenario: Put eight monthly categories in a 320px-wide vertical bar chart and name the final category "September forecast". The last tick is roughly half a band plus the 12px chart padding from the right edge. The centered label extends by half its measured width, carrying its final characters past that edge. The layout reserves space below the axis for the label's height but never accounts for its overhang along the axis.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/compile.ts
- size: function
- cause: axis layout accounts only for perpendicular label extent
- confidence: sure

## Files read

packages/plot/src/PlotView.tsx
packages/plot/src/axes.ts
packages/plot/src/chartTitle.ts
<!-- done: 5 findings, files read: 3 -->
