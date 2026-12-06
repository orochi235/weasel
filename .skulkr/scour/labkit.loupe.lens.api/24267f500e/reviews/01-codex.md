# labkit.loupe.lens_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked difference rendering, frame mapping, lens actions and scene state, hit and shape geometry, wheel handling, and overlay timing hooks.

## Findings

- **Difference view can highlight capture misalignment as a content change** (low). `packages/labkit/src/loupe/lens/difference.ts:88` normalizes density and compares bitmap indices directly. Each capture carries its own reticle offset, yet only the baseline offset is used to position the result. When same-size captures return different offsets, pixels at different positions relative to the reticle are compared, which can highlight unchanged detail.
