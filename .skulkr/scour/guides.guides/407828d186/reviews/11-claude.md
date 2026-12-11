## A resize's "equal to my other gap" offer picks a different neighbor than the gap check does, so it misses when the box overlaps a sibling
- where: packages/guides/src/guides/alignment/spacing.ts:118 (spacingOffers)
- scenario: Resize b's right edge (`moving.x = 'max'`). b is x 100..200, y 0..100. A is x 0..50, y 0..30. C is x 80..120, y 60..100, so C overlaps b's left part. D is x 300..350, y 0..100. `spacingOffers` picks its left neighbor by b's center (`hi(t) <= center`), which gives C, with L = 120. The own-gap size is then `bLo - L = -20` and never gets offered. But `ownGaps` takes the left neighbor as the nearest box fully before `lo(b)`. That is A, with a gap of 50, and C does not block that strip. So placing b's right edge at 250 (gap 50 to D, equal to the gap to A) is a valid equal spacing that `hasGap` would accept, yet it is never offered. The same split affects `'min'` through `own = [R - bHi]`. Two definitions of "neighbor" answer the same question in two places.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: neighbor picked by center in spacingOffers vs. strictly beside in ownGaps
- confidence: likely

## siblingIds treats a moving node's own ancestor as a sibling when the selection spans nesting levels
- where: packages/guides/src/guides/alignment/sceneBounds.ts:73 (siblingIds)
- scenario: Select child c inside group G, plus a root node X. `parents` = {G, null}. `moving` holds c, X and their descendants, but not c's ancestors. So G, a root, comes back as a "sibling" of X. G's drawn box contains c. The alignment and equal-spacing snaps then target the edges of a box that holds part of the selection and lags behind it during the drag, so the selection snaps against itself. Ancestors of moving ids should be excluded the same way descendants are.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/alignment/sceneBounds.ts
- size: function
- cause: only descendants excluded, ancestors of the moving set not
- confidence: likely

## `color`'s doc says it fills the gap labels, but the labels take `gapColor`
- where: packages/guides/src/guides/layer.ts:118 (createGuidesLayer draw)
- scenario: `createGuidesLayer({ color: 'red', gapColor: 'green' })`. The `color` option is documented as "Stroke color, and the gap labels' fill". But `measuredSegmentCommands(..., gapColor)` passes `gapColor` as the pill color, so the labels draw green, not red. The doc and the code disagree on which option colors the label.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
- size: line
- cause: option doc out of step with draw call
- confidence: sure

## Files read
packages/guides/src/guides/alignment/derive.ts
packages/guides/src/guides/alignment/finite.ts
packages/guides/src/guides/alignment/index.ts
packages/guides/src/guides/alignment/match.ts
packages/guides/src/guides/alignment/sceneBounds.ts
packages/guides/src/guides/alignment/spacing.ts
packages/guides/src/guides/alignment/types.ts
packages/guides/src/guides/index.ts
packages/guides/src/guides/layer.ts
packages/guides/src/guides/ops.ts
packages/guides/src/guides/sameGuide.ts
packages/guides/src/guides/types.ts
packages/guides/src/guides/useGuides.ts

<!-- done: 3 findings, files read: 13 -->
