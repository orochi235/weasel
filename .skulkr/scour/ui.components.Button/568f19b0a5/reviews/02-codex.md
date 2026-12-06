# ui.components.Button single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on button semantics, style variants, and agreement between measurement and drawing.

## Findings

- **A full-width button still measures at its intrinsic width** (existing ledger finding, still present). `packages/ui/src/components/Button/Button.tsx:197` measures a button face that omits `fullWidth`, while the draw call forwards the original prop. The CSS then sizes the rendered button to its container. A consumer of the measure/draw contract can allocate a smaller width than the button will actually use when placed in a wider container.

No new distinct finding confirmed in this pass.
