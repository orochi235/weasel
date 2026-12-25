## A lead reservation that makes an otherwise impossible follower chain fit is never tried
- where: packages/guides/src/layout/strategies/followers.ts:58 (wholeDropLandings)
- scenario: In an empty 100 × 100 quadtree at depth 2, drag a 20 × 20 lead and two followers with nearestWithin tolerance 26. The first follower is 40 × 40 with probe (49,25), so it prefers the top-left quadrant and can also take the top-right. The second is 20 × 20 with probe (32,32), so all its eligible cells are in the top-left quadrant. The initial pass rejects the second follower and suppresses every lead offer. A lead landed at (12.5,12.5) would force the first follower into the top-right quadrant and leave the second follower's nearest eligible cell at (37.5,37.5) open.
- evidence: read
- severity: medium
- size: function
- cause: assumes a failed greedy pass stays failed when an offer is removed
- confidence: sure

## A custom snap can land a follower in a different cell from the one it picks after the lead
- where: packages/guides/src/layout/strategies/followers.ts:61 (wholeDropLandings)
- scenario: Use a typed custom snap that selects the second offered target when available. In an empty depth-1 quadtree, the follower initially picks the top-right cell. For the lead offer at the top-left, the cached follower choice does not clash and is reused. With the top-left reserved, the second remaining offer is the bottom-left cell, so this drop should take the follower there. The cached choice is stored in the target metadata and used on commit.
- evidence: read
- severity: low
- size: design
- cause: optimization assumes every snap selects from a fixed preference order
- confidence: sure

## The fallback arrival search can spend more than its stated placement budget
- where: packages/guides/src/layout/strategies/arrivals.ts:65 (searchInserts)
- scenario: A single arrival into a full sequence of 5,000 children fails the initial scan. The fallback starts with zero calls spent and performs all 5,001 placement calls in rankedIndices even though its budget is 4,096. The same overrun can happen deep in the fallback when one call remains and a long sequence must be ranked.
- evidence: read
- severity: low
- size: function
- cause: budget checked between complete index scans
- confidence: sure

## Pack can reverse surviving children when a zero-height shelf shares a baseline
- where: packages/guides/src/layout/strategies/shelfOrder.ts:86 (shelfOrder)
- scenario: Pack A (6 × 0), B (4 × 0), then C (7 × 2) into a width-10 container with no gap. A and B are on the first shelf and C wraps, so all share y and their x positions are 0, 6, 0. Remove A. B and C have distinct x coordinates, so departure skips replay and reads C before B. Repacking moves C to the first shelf and B to y=2. Retaining the original survivor order would put B first and C at y=0.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/pack.ts, packages/guides/src/layout/strategies/shelfOrder.ts
- size: design
- cause: survivor coordinates lose the distinction between shelves on the same baseline
- confidence: sure

## Pack's content extent clips existing children after a width reduction
- where: packages/guides/src/layout/strategies/pack.ts:138 (contentExtent)
- scenario: A scroll pack contains an 80-unit-wide child at its left edge. Reduce the container width from 100 to 60. The child cannot be shelved at the new width, so childPoses retains the stored 80-unit box. contentExtent still reports width 60, leaving the last 20 units outside the reported scrollable region.
- evidence: read
- severity: medium
- size: function
- cause: content extent measures vertical reach only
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
