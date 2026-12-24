# plot.part2_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked Radar, Sankey, Timeline, and XY chart compilation and editing, including data and schema operations and layout limits.

## Findings

- **An XY line chart draws across missing data rows** (low). `packages/plot/src/xychart/compile.ts:139` removes missing values before building the polyline at line 150. Chart edits can represent an interior missing value as `NaN`, so the line connects the samples on either side and visually implies continuity across a category with no measurement.
- **Tiny positive Sankey flows can disappear** (low, existing ledger finding, still present). `packages/plot/src/sankey/layout.ts` can overflow its height-to-flow ratio for very small positive totals, then replace the infinite scale with zero. That collapses the nodes and ribbons even when the flows have valid proportions.
