# ui-canvas_1 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on canvas panels, plot table row identity, rulers, and gradient and layer controls.

## Findings

- **Rejected plot table edits can retain proposed data snapshots** (existing ledger finding, still present). `packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:39` records every resulting snapshot before the host accepts it. The array is cleared only when the `data` reference changes. If a host repeatedly declines changes and retains the same data, proposals accumulate for the lifetime of the mounted panel.

No new distinct finding confirmed in this pass.
