# text_2 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on text measurement, pose layout inputs, and canvas label rendering.

## Findings

- **A failed label renderer leaves canvas drawing state changed** (low). `packages/text/src/renderLabel.ts:40` saves the canvas state and applies the label's font, baseline, alignment, and paint. It then calls the supplied text renderer at line 56 with restoration occurring only after it returns. If that callback throws and the caller continues drawing, subsequent output can inherit the label's settings and the unmatched saved state stays on the canvas stack.
