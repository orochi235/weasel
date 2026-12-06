# ui.testing — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] The visibility test helper counts transparent controls as visible

`packages/ui/src/testing/shown.ts:5` checks visibility, display, and small clipping boxes, but treats a control under an opacity-zero ancestor as visible. A test relying on this helper to assert that a control is visibly presented can pass while the entire control is transparent.
