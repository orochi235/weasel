# ui.components.Badge_2 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on split badge interaction, logical padding, outline composition, and geometry measurement.

## Findings

- **A Space release can activate a badge that never received the press** (existing ledger finding, still present). `packages/ui/src/components/Badge/BadgeLabel.tsx:77` clicks on a local Space keyup without checking that the same label accepted its keydown. If focus moves onto the split label before release, the badge can run an unintended action.
- **Vertical writing can give a badge padding on the wrong axis** (existing ledger finding, still present). `packages/ui/src/components/Badge/paddingSides.ts:63` maps readable block padding to top and bottom and a single inline value to left and right. Vertical writing modes swap those axes.

No new distinct finding confirmed in this pass.
