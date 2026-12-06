# ui.components.part8_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] An interactive span child mounts twice when the played layer is shown

`packages/ui/src/components/SpanStrip/SpanSegments.tsx:28` renders caller-supplied span content in both the base segment and the played layer at line 48. `inert` and `aria-hidden` prevent duplicate interaction and announcements but still mount both React subtrees. A child with effects, data loading, or generated markup tied to a fixed ID can run twice or create duplicate IDs.
