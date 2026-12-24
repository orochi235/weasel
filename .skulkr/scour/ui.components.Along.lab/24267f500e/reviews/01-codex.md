# ui.components.Along_1 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on curved label sizing and bidi ordering, along-track placement, and the representative controls in the lab stories.

## Findings

- **Curved label glyph spacing accumulates integer rounding** (existing ledger finding, still present). `packages/ui/src/components/Along/CurvedLabel.tsx:47` reads each span's integer width and uses those widths as advances on the track. Fractional widths are lost per span, so a long label can be visibly tighter or looser than its glyphs require.
- **An already mounted curved label can keep its old bidi ordering after the engine changes** (low). `packages/ui/src/components/Along/CurvedLabel.tsx:38` memoizes visual order from only text and direction. A late engine registration or replacement can leave the label in the previous order even after it rerenders with the same text and direction.
