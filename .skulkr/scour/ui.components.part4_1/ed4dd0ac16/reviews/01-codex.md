# ui.components.part4_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] A controlled floating panel can keep a position its owner declined

`packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:101` keeps the post-release position until the owner supplies a different placement object. At lines 184–188 the preview is retained even when the owner declines the placement update. A caller can keep its saved position while the panel continues showing the unaccepted drop indefinitely.
