# Findings: guides.guides

## A box stacked exactly on a sibling reports that sibling's gap as an equal spacing and snaps onto it
- where: packages/guides/src/guides/alignment/spacing.ts:195 (equalGaps)
- scenario: targets A at x 0..10 and C at x 30..40 (same row); the moving box `b` is a copy of C sitting exactly on it, which is where an alt-drag duplicate starts and where any drag passing over C lands. `measureGapSpans` gives the gap A–C (10..30). `referenceGaps(b)` keeps it: `hitsStrip` tests `lo(b) < g.max - EPS`, and `lo(b) = 30 = g.max`, so b does not count as inside it. `ownGaps(b)` gives the gap A–b (10..30) as well: C does not block it for the same strict-edge reason. `equalGaps` then has two gaps of size 20, which are the same gap measured twice, so `all.length >= 2` holds. `spacingOffers` offers `L + g - bLo = 0` (and from nearby, the move back onto C), and `matchSpacing` returns a spacing snap that pulls the copy onto its original, with `gapsX` holding two identical markers drawn on top of each other. It should offer nothing: only one gap exists, and the rule is that a gap alone "spaces nothing equally".
- evidence: read (traced by hand through `measureGapSpans`, `referenceGaps`, `ownGaps`, `equalGaps` and `spacingOffers`)
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: own gaps not deduplicated against coincident reference gaps
- confidence: likely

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

<!-- done: 1 findings, files read: 13 -->
