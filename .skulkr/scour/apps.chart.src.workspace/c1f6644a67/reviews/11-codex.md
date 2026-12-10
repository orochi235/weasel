# apps.chart.src.part1_1 — Codex single pass

Reviewed Weasel main at 04f4b297dfaacb007340a2ce7a6b3293d76657fa. Static review of the chart workspace, file commands, New dialog, sequence and data panels, stencils, layout command, and application shell.

## A pending Open can replace a newer chart created with New

`apps/chart/src/NewChartDialog.tsx:19` replaces the document synchronously, independent of the asynchronous load guard used by Open in `apps/chart/src/chartCommands.ts:62`. While an earlier file read is pending, the user can create a chart from a template. Creating the chart does not invalidate the pending load, so that older operation can still replace the new chart as soon as its read finishes. Invalidate pending file loads on successful New so the later document replacement wins.

Evidence is the static control flow through `loadLatestChart` and `replaceChartWithDocument` in chart persistence. No browser test was run.
