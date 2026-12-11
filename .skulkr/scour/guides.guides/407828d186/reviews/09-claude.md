## A box on top of an identical sibling counts its own gap twice and snaps to "equal spacing" with itself
- where: packages/guides/src/guides/alignment/spacing.ts:195 (equalGaps)
- scenario: Alt-drag duplicate (or paste in place) in a row `A  [orig]  B`: the moving copy `b` starts exactly over `orig`, which is a target. `referenceGaps(b, measured)` keeps the measured gap A→orig (b does not stand inside it), and `ownGaps(b)` yields A→b, the same interval; `orig` does not block it because `hitsStrip` needs `lo(orig) < g.max - EPS` and `lo(orig) === g.max`. `equalGaps` concatenates the two without deduping, so `own.length === 1`, `all.length === 2`, and `hasGap` passes. In `spacingOffers` (`edge 'both'`), `orig` straddles b's center so it is neither `left` nor `right`; `left = A` and the offer `L + g - bLo` is delta 0. `matchSpacing` therefore reports an x snap at delta 0 with `gapsX` holding two coincident markers for one real gap, so the duplicate sticks at its origin within tolerance and draws an equal-spacing mark nothing justifies. It should report no spacing match there: the reference gap is the box's own gap measured off its twin.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/spacing.ts
- size: function
- cause: reference and own gaps not deduped against each other (`distinctGaps` runs only inside each list)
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
