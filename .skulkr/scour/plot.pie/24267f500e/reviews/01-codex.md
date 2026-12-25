# plot.part2_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked packet field edits, pie and quadrant compilation and editing, radar layout and values, and plot scene replacement and view synchronization.

## Findings

- **A pie legend can extend outside the chart when it has many slices** (low). `packages/plot/src/pie/compile.ts:62` centers the full row stack around the available area's midpoint without fitting it to the available height. When the stack is taller than that area, labels spill above or below it and can overlap the chart title or neighboring content.
- **Editing plot data can delete unrelated children of the chart** (medium, existing ledger finding, still present). `packages/plot/src/plotScene.ts:114` removes every child of the plot root before rebuilding generated marks. Unrelated children, such as annotations, disappear when the chart is edited or redrawn.
