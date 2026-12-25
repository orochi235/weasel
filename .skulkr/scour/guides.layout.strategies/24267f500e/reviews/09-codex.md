## A snap that depends on available choices can lose valid group landings
- where: packages/guides/src/layout/strategies/followers.ts:49 (wholeDropLandings)
- scenario: In an empty 100 × 100 quadtree with maxDepth 2, drag a 30 × 30 lead and a 10 × 10 follower using a snap that rejects menus with more than twelve choices and otherwise picks the nearest. The lead has four options. The follower rejects the preliminary sixteen options, so the strategy offers no targets. Each actual lead placement removes four follower cells, leaving twelve, so all four lead placements should be offered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconstrained snap treated as a fixed preference ranking
- confidence: sure

## Arrival backtracking can exceed its limit on placement calls
- where: packages/guides/src/layout/strategies/arrivals.ts:65 (searchInserts)
- scenario: Batch-insert two equal-size children into a pack layout that holds 101 and already has 100. The fallback ranks 101 indices for the first arrival, then tries 102 failing indices for the second at each branch. It starts branch 40 at 4,079 placement calls and runs all 102 calls before checking the budget again, reaching 4,181 despite the 4,096-call cap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: budget checked outside candidate enumeration
- confidence: sure

## Deleting from coincident shelves can push a surviving child past the right edge
- where: packages/guides/src/layout/strategies/pack.ts:48 (closeShelfGaps)
- scenario: In a 10 × 11 pack with zero gap, lay out children of sizes 6 × 0, 4 × 0, 6 × 1, 4 × 1, 6 × 10 and 4 × 10 in that order. The first two shelves share y = 0. Delete the 6 × 1 child. The fresh pack now needs height 20, so departure falls back to closing gaps. The fallback groups all three surviving children at y = 0 into one shelf and places the 4 × 1 child at x = 10 instead of compacting it on its own shelf.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/shelfOrder.ts
- size: design
- cause: shared top coordinate used as shelf identity
- confidence: sure

## Pack content extent omits horizontal overflow after a width reduction
- where: packages/guides/src/layout/strategies/pack.ts:138 (contentExtent)
- scenario: Put an 80-wide child in a 100-wide scroll pack then narrow the container to 60. Shelving rejects the oversized child and resting preserves its 80-wide box. The extent still reports width 60 because it measures only the bottom edge. The reported region should cover the resting child so a scrolling host can reach the rest of it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: extent measures only vertical reach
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

<!-- done: 4 findings, files read: 11 -->
