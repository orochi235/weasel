# apps.chart.src.pipeline review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: workspace and stage controls, audio and image execution, grouping, layout and page commands, and document history and persistence.

## Findings

1. **A pending Open can replace a pipeline created with New.** Open waits for the chosen file's text before replacing the document. New replaces the document immediately, and neither command invalidates a pending Open (`apps/chart/src/pipeline/pipelineCommands.ts:41`, `:50`). If the read finishes after New, the earlier file replaces the new pipeline and resets the workspace selection. The replacement enters the normal undo history.
