## spacingOffers takes a sibling the box overlaps as its neighbor, so the real neighbor's equal gap is never offered
- where: packages/guides/src/guides/alignment/spacing.ts:122 (spacingOffers)
- scenario: box b x=[100,200]; sibling C x=[90,140] overlapping b (sharing its y range); sibling A x=[0,50]; a reference gap of 30 elsewhere (D x=[300,350], E x=[380,430]). `left` is picked as the target with the greatest `hi` ≤ b's center, which is C (hi 140), not A, so the only "beside left" offers are 140+g−100. Placing b at x=80 (30 right of A) gives a valid equal gap — `ownGaps` at that position counts A as the left neighbor and C does not stand in the A–b strip — but it is never offered. `ownGaps`, which the doc says names "the neighbors spacingOffers places it against", picks neighbors strictly outside b (`hi(t) <= lo(b) - EPS`), so the two disagree whenever a sibling overlaps the box on the axis.
- evidence: read
- severity: low
- size: function
- cause: neighbor choice by center instead of by the box's edge, unlike ownGaps
- confidence: likely

## matchSpacing re-measures every sibling gap on each call, though its own helper says a per-frame caller keeps them
- where: packages/guides/src/guides/alignment/spacing.ts:233 (matchSpacing)
- scenario: a drag calls `matchSpacing(bounds, siblings, …)` on every pointer move while the siblings stand still. Each call runs `measureGapSpans` on both axes (quadratic in siblings: per box an `ahead` scan, plus a `hitsStrip` scan over every target per tied neighbor), and then `hasGap` → `ownGaps` (another O(n) scan with O(n) strip checks) for every distinct reference size offered. `measureGapSpans`' doc says "a caller matching every frame keeps the result while the targets stand still", but `matchSpacing`, the public per-frame entry point, takes no measured gaps and caches nothing, so no caller can keep them. With a few hundred siblings this is about n² work per pointer move.
- evidence: read
- severity: low
- size: function
- cause: measured gaps not accepted or cached across calls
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

<!-- done: 2 findings, files read: 13 -->
