# plot.part1_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked Gantt scheduling and date parsing, chart layout, drag and text editing, schema fields, and task and section operations.

## Findings

- **Changing a Gantt chart's date format can move existing tasks and drop exclusions** (medium). `packages/plot/src/gantt/structure.ts:144` saves the new format without translating existing date strings. The scheduler then parses task starts, ends, and date exclusions using the new format. Dates that no longer parse fall back to the chart start or the task start, and unreadable date exclusions are ignored. A format-only edit can therefore change the schedule.
