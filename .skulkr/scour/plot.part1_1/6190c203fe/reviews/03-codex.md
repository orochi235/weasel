## Dense xycharts in PlotView lose drag editing
- where: packages/plot/src/PlotView.tsx:58 (Inner)
- scenario: Mount a 600-pixel-wide PlotView on a 1× display with a daily line series of 365 values. The aggregate painter replaces the unselected point marks with a summary. The drag handle layer filters out marks the view skipped, so pressing where a point stood no longer starts an edit. PlotView exposes no aggregation option for a host that needs to keep those points editable.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: automatic aggregation without a route back to editable detail
- confidence: sure

## An axis with no ticks still takes room for ticks and labels
- where: packages/plot/src/axes.ts:57 (axisRoom)
- scenario: Render a bottom axis with a band scale whose category domain is empty, as when initializing an xychart before adding categories. With no title, axisMarks draws only the rule at the axis line, while axisRoom still subtracts nine pixels from the available plot height for nonexistent ticks and labels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional tick and label spacing
- confidence: sure

## withTitle promises to preserve optional title literal types after replacing them
- where: packages/plot/src/chartTitle.ts:33 (withTitle)
- scenario: A consumer declares a chart spec with an optional title typed as `title?: 'Sales'` and passes it to withTitle with the new text `'Revenue'`. The optional property passes the generic constraint and the result is still typed as having only `'Sales'` or an absent title, even though the returned title is `'Revenue'`.
- evidence: read
- severity: low
- fix:
- size: design
- cause: casting the replacement string back to the original subtype
- confidence: sure

## Files read

packages/plot/src/PlotView.tsx
packages/plot/src/axes.ts
packages/plot/src/chartTitle.ts

<!-- done: 3 findings, files read: 3 -->

