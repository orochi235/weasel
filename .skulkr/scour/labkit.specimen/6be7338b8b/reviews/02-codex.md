# labkit.specimen single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked section and cell composition, interactive samples, overlay placement, and the grid and cell styles.

## Findings

- **The specimen grid overflows narrow hosts** (low). `packages/labkit/src/specimen/Specimen.less:31` sets a 260px minimum track even when the padded specimen has less space available. Embedded previews narrower than that track can show a horizontal scrollbar or clip the right side of the controls when the host clips overflow.

The enabled JobProgress Cancel example with an empty handler is already recorded in the ledger.
