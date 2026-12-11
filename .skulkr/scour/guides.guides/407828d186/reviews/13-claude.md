# Findings: guides.guides

## `spacingOffers` picks a sibling the box overlaps as its neighbor, so it never offers the spacing against the real neighbor that `ownGaps` measures
- where: packages/guides/src/guides/alignment/spacing.ts:118 (spacingOffers)
- scenario: targets T = {x:0,y:0,w:10,h:10}, t = {x:45,y:0,w:5,h:10}, plus a reference pair A = {x:0,y:200,w:10,h:10}, B = {x:30,y:200,w:10,h:10} (gap 20). Drag b = {x:40,y:0,w:40,h:10} (center 60) with tolerance 12. `left` is chosen as the box with the greatest `hi` at or before b's center, so it is t (hi 50, inside b), not T (hi 10). The only offers are placements against t (b at x 70, delta 30, out of reach). The placement b at x 30, a gap of 20 to T with t still inside b and not in the strip 10..30, is valid by `ownGaps`/`hasGap` (whose `before` filter takes only boxes with `hi <= lo(b)`), but it is never offered, so no snap happens. The same happens on the right side (`lo(t) >= center` accepts a box b overlaps), and for `'max'`/`'min'` resizes the `own` gap becomes `bLo - L < 0` and is discarded, so the "match my other side" offer is lost too. The neighbors should be chosen the way `ownGaps` chooses them: boxes wholly before `lo(b)` / after `hi(b)` (the doc on `ownGaps` already claims they are "the neighbors `spacingOffers` places it against").
- evidence: read
- severity: medium
- size: function
- cause: neighbor choice answered two ways (center test vs. edge test)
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
