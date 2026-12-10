# apps.chart.src.pipeline — Codex single pass

Reviewed Weasel main at 04f4b297dfaacb007340a2ce7a6b3293d76657fa. Static review of pipeline document state, command handling, image and audio runs, page controls, palettes, and parameter edits.

## Pipeline Open can apply file reads out of order

`apps/chart/src/pipeline/pipelineCommands.ts:44` commits every completed read. Two selected files can finish reading in reverse order, so the older selection replaces the document that the newer one already opened. Track the latest selection for the pipeline and discard stale results and stale read errors.
