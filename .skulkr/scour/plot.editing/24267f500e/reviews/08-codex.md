# plot.part1_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked plot view and axis layout, title placement, editor wiring and schemas, text edit folding, and drag affordances and previews.

## Findings

- **A rotated plot can capture drags outside its visible box handle** (low). `packages/plot/src/editing/handleLayer.ts:115` expands the transformed handle to an axis-aligned world box. The exclusive hit region at line 135 uses that whole rectangle. For a rotated bar, the corners of the hit rectangle extend into empty space or adjacent marks, where a press can start editing the bar the pointer never touched.
