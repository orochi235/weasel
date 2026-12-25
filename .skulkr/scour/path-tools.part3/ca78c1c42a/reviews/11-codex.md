# path-tools.part3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked Shape Builder gestures, shared path and outline helpers, Knife and Snip, Spiro, Tug, and warp gesture and settings paths.

## Findings

- **Finishing a one-point Knife cut silently discards its starting point** (low). `packages/path-tools/src/slice/slicePendingCut.ts:111` enables Finish as soon as any point is placed. The finish helper resets the pending cut before checking that it has the two points required to commit. Pressing Enter after placing only the first point removes the starting point and leaves no cut or feedback.
