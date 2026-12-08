# labkit.loupe.lite single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked lightweight lens placement, gesture and sampling wiring, source attachment, lens reporting and damage, and preset and story integration.

## Findings

- **A visible lite lens can keep sampling old screen coordinates after its host moves** (low). `packages/labkit/src/loupe/lite/useLitePlacement.ts:76` recomputes client coordinates when the local aim, visibility, host ref identity, or display density changes. A scroll or layout shift can move the host while all those inputs stay the same. The bubble and its capture request can then disagree about what lies under the lens until further pointer input.
- **A replacement lens-report callback misses the currently visible lens** (low). `packages/labkit/src/loupe/lite/useLensReport.ts:15` deduplicates reports solely by the lens geometry while storing the callback separately. A callback first attached or replaced while the lens is stationary receives no current value until the lens changes or closes. A host using that callback to paint a hollow lens can therefore stay blank while the lens is visible.
