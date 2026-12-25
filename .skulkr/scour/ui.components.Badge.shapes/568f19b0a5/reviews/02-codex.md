# ui.components.Badge.shapes single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on shape dimensions and insets, mask composition, and focus decoration.

## Findings

- **A perforated badge can clip away its keyboard focus ring** (existing ledger finding, still present). `packages/ui/src/components/Badge/shapes/Perforated.tsx:64` draws the focus rectangle outside the body while applying the same mask that exposes only the body's rectangle and subtracts the perforations. The mask can hide the focus outline, leaving no visible focus feedback for the badge.

No new distinct finding confirmed in this pass.
