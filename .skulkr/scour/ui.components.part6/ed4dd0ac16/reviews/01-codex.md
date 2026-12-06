# ui.components.part6 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] A constant data range generates invalid plot positions

`packages/ui/src/components/Plot2D/geometry.ts:38` divides by the caller's axis span without handling coincident bounds. `Plot2D.tsx:173` exposes this mapping directly. A caller using the minimum and maximum of constant data can get nonfinite drawing coordinates and lose the points or ticks on that axis.
