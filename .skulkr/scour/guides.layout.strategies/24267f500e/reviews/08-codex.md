## The batch-arrival search can exceed its placement budget
- where: packages/guides/src/layout/strategies/arrivals.ts:65 (searchInserts)
- scenario: A multi-child arrival in a large packed container exhausts the greedy path and enters backtracking. If 4095 placement calls have already been spent and the current sequence has 100 children, ranking tries all 101 insertion indices before the budget is checked again. The fallback promises at most 4096 placement calls.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/arrivals.ts
- size: function
- cause: budget checked outside candidate enumeration
- confidence: sure

## A custom snap can discard lead targets that would land the whole drag
- where: packages/guides/src/layout/strategies/followers.ts:57 (wholeDropLandings)
- scenario: Configure quadtree with a snap that picks nearest in the lead's probe region and requires an unambiguous choice in the follower's region. With two free equal-sized cells and a two-member drag, the follower rejects its two initial offers and the helper returns no lead targets. Taking either lead cell would leave the follower the sole target it accepts.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/followers.ts
- size: function
- cause: assumes removing offers cannot turn rejection into acceptance
- confidence: sure

## A custom snap can leave a follower at a target it would reject
- where: packages/guides/src/layout/strategies/followers.ts:61 (wholeDropLandings)
- scenario: A quadtree snap picks nearest in the lead's probe region and requires at least two options in the follower's region. With two free equal-sized cells, the follower initially picks the first. The helper offers the second cell to the lead and caches the follower's original pick because the cells do not clash. With the lead in the second cell, the follower would reject its sole remaining option.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/followers.ts
- size: function
- cause: assumes removing an unchosen offer preserves the choice
- confidence: sure

## Departure compaction can push a child past the right edge
- where: packages/guides/src/layout/strategies/pack.ts:48 (closeShelfGaps)
- scenario: In a 100 × 100 reject-mode pack with gap 0, shelve a 100 × 0 child on the first shelf, then 40 × 40 and 60 × 40 children on the second shelf, then 40 × 60 and 60 × 60 children on the third. Delete the 40 × 40 child. Fresh shelving needs 160 height, so the departure fallback runs. The first two shelves share y=0, so the 100-wide child advances the fallback cursor to x=100 and the surviving 60-wide child is placed entirely outside the container. It should slide to x=0 on its own shelf.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/pack.ts
- size: function
- cause: uses top y alone to identify shelves
- confidence: sure

## Pack omits horizontal overflow from its reported content extent
- where: packages/guides/src/layout/strategies/pack.ts:138 (contentExtent)
- scenario: In a scroll-mode pack, shrink a 100-wide container holding an 80-wide child to 60. Shelving refuses the wider child and childPoses preserves its stored 80-wide pose. The extent still reports width 60, so the host computes no horizontal scroll range for the clipped portion.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/pack.ts
- size: function
- cause: measures only the bottom edge of resting children
- confidence: sure

## Files read

packages/guides/src/layout/perContainer.ts
packages/guides/src/layout/snaps.ts
packages/guides/src/layout/strategies/arrangements.ts
packages/guides/src/layout/strategies/arrivals.ts
packages/guides/src/layout/strategies/followers.ts
packages/guides/src/layout/strategies/freeform.ts
packages/guides/src/layout/strategies/index.ts
packages/guides/src/layout/strategies/pack.ts
packages/guides/src/layout/strategies/quadtree.ts
packages/guides/src/layout/strategies/sequence.ts
packages/guides/src/layout/strategies/shelfOrder.ts

<!-- done: 5 findings, files read: 11 -->
