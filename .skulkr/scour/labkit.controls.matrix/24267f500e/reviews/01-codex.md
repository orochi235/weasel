# labkit.controls_3 single-pass review

Reviewed Weasel main at `c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3`. Scope included control rows, draft dialogs, matrix cells, editors and headers, and the heading and motif stories.

## Findings

- **Non-clearable matrix color cells cannot edit opacity** (low). `packages/labkit/src/controls/MatrixCell.tsx:159` routes these cells directly to an RGB-only color input. For an alpha-enabled preference, the change handler always recombines the picked RGB with the previous alpha. The cell exposes no opacity control or route to the popover, so users can edit hue but cannot change opacity from the matrix.

The shared open flag in the draft dialog matches a finding already recorded in the parent ledger.
