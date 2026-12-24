# ui.components.Badge.effects_1 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on Badge perimeter offsets, effect spacing, mask coverage, and crawl continuity.

## Findings

- **Irregular puff heights can jump at a crawl boundary** (existing ledger finding, still present). `packages/ui/src/components/Badge/effects/Puffs.tsx:25` selects the nearest bump using the current crawl phase, then picks its height variation by the bump index at line 28. A phase wrap leaves bumps in equivalent perimeter positions but shifts the indices used for their heights, so the contour can jump instead of crawling smoothly.

No new distinct finding confirmed in this pass.
