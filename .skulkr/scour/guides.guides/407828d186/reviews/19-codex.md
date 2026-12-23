## A replacement with a different guide ID silently performs an add
- where: packages/guides/src/guides/ops.ts:55 (createReplaceGuideOp)
- scenario: A guide editor passes its current guide as `from` and a newly constructed guide with a new ID as `to`. The operation leaves the original guide and adds a second one. The documented replacement requires one shared ID, but the signature accepts both independently and the operation never checks the invariant.
- evidence: read
- severity: medium
- fix: packages/guides/src/rulers/actions.ts
- size: design
- cause: replacement identity is supplied twice and only the destination ID is consulted
- confidence: sure

## A gap between flat boxes survives an object visibly blocking it
- where: packages/guides/src/guides/alignment/spacing.ts:32 (hitsStrip)
- scenario: Measure horizontal gaps between horizontal lines covering x=0–10 and x=30–40 at y=10, with another short horizontal line at the same y inside the gap and touching the first line at x=10. The nearest positive gap from the first line is measured through the blocking line because the shared cross span is a point and the blocker cannot satisfy the strict inequalities around it.
- evidence: read
- severity: medium
- size: function
- cause: strip intersection uses strict interval tests even for a point cross span
- confidence: sure

## An abutting box can be skipped when measuring its neighbor's gaps
- where: packages/guides/src/guides/alignment/spacing.ts:60 (measureGapSpans)
- scenario: Put boxes A at x=0–10, B at x=10–20, and C at x=30–40. Use y=0–20 for A, y=0–8 for B, and y=12–20 for C. The nearest-neighbor rule sees B as the nearer box sharing A's vertical range, but filtering zero distances before choosing a neighbor lets A advertise a positive gap to C. The same eligibility rule in ownGaps can advertise a farther gap when the moving box contacts its nearer neighbor.
- evidence: read
- severity: low
- size: function
- cause: positive-gap filtering precedes neighbor selection
- confidence: sure

## End ticks disappear while they are still inside the canvas
- where: packages/guides/src/guides/layer.ts:99 (createGuidesLayer)
- scenario: Pan a spanned vertical guide to screen x=-2 with the default 1px stroke and 6px ticks and both ends vertically in view. Each tick reaches x=1, but the layer culls the whole path. The horizontal branch has the same problem at the top and bottom.
- evidence: read
- severity: low
- size: line
- cause: viewport rejection accounts for stroke width alone
- confidence: sure

## Drawing-equivalent gaps with different spans are filtered according to target order
- where: packages/guides/src/guides/alignment/spacing.ts:70 (measureGapSpans)
- scenario: Put two left boxes at x=0–10 with y ranges -10–10 and -20–20, and one right box at x=30–40 with y=-20–20. Both gaps have the same drawn endpoints and y=0 midpoint. A moving box at x=15–20 and y=12–18 blocks only the wider strip. Ordering the wide left box first causes referenceGaps to discard the size-20 reference entirely. Ordering the narrow one first retains it, although the geometry is identical.
- evidence: read
- severity: medium
- size: function
- cause: deduplication discards span information before the occupancy test
- confidence: sure

## Editing a returned gap can change subsequent spacing snaps
- where: packages/guides/src/guides/alignment/spacing.ts:182 (equalGaps)
- scenario: With 10-unit-wide targets at x=0, 30, and 100, match a 10-unit-wide box at x=58 on their row with a 5-unit tolerance. The result snaps by +2 and includes reference gap 10–30. A caller clips that marker in place for a custom overlay by reducing its max to 25. The next identical match reuses the cached reference with size 15 and misses the +2 snap. The returned mutable markers should be safe to customize without changing the matcher.
- evidence: read
- severity: medium
- size: line
- cause: mutable result aliases cached reference geometry
- confidence: sure

## Mutating the exposed guide list bypasses repaint notifications
- where: packages/guides/src/guides/useGuides.ts:9 (UseGuidesReturn)
- scenario: A guide panel sorts the mutable `guides` array in place to present its list, or updates a guide offset directly in that list. The snap getter immediately reads the changed store, but subscribed overlays receive no invalidation and the hook schedules no render. The same issue occurs when mutating the initial list after mount.
- evidence: read
- severity: medium
- size: design
- cause: public mutable arrays and guide objects alias the store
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
<!-- done: 7 findings, files read: 13 -->
