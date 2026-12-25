# paint_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked paint identity and resolution, pattern transforms, preview and ramp generation, and stroke trim and width helpers.

## Findings

- **Gradient swatches smooth out hard color stops** (low). `packages/paint/src/paintPreview.ts:104` samples the gradient at evenly spaced positions without forwarding its stop offsets to the sampler. A hard transition between those positions becomes a band of blended colors in the swatch even though the scene draws an abrupt edge.
- **Decomposing a pattern transform with zero X scale can change the surviving axis** (low). `packages/paint/src/patternTransform.ts:46` sets rotation to zero when the first column vanishes and retains only the vertical component of the second column upon recomposition. A rotated pattern with zero X scale can therefore lose the direction of its remaining axis when its transform is edited through the decomposed controls.
