# path-tools.part1_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked fairing and feature wiring, fillet radius allocation, command and drag behavior, panel values, and widget placement and picking.

## Findings

- **The fillet radius readout can overstate the cut on the canvas** (low). `packages/path-tools/src/fillet/filletControls.ts:82` reads the stored radius. `cornerFrames` already supplies the effective trim after applying edge capacity and neighboring cuts. When a path's edges shorten after a radius was saved, the panel can continue showing the old value while the corner visibly uses a smaller cut.
- **Visible corners of the fillet widget extend outside its hit area** (low). `packages/path-tools/src/fillet/filletWidgets.ts:46` gives the square a 4.5-pixel half-side, and its uncut corners lie about 6.36 pixels from the center. The six-pixel hit radius at line 58 excludes those tips, so a press on part of the drawn control can miss it.
