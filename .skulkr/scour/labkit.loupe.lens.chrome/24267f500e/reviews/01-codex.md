# labkit.loupe.lens_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked capture display, grid and comparison rendering, lens input and layout, live copies, and overlay styles and stories against existing ledger findings.

## Findings

- **The pixel grid can display the previous reticle position's edge tint** (low). `packages/labkit/src/loupe/lens/GridCanvas.tsx:28` validates the saved capture against the current factor, size, and DPR. Moving the reticle leaves all three unchanged. The old grid and tint can remain over a different image until the delayed capture succeeds. The existing finding about drawing an old capture at a new factor or size covers different request fields.
