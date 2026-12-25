## Quadtree accepts an oversized child into a root cell that cannot hold it
- where: packages/guides/src/layout/strategies/quadtree.ts:168 (depthOf)
- scenario: Drag a 120 × 120 rectangle into an empty 100 × 100 quadtree. The root is offered and the rectangle lands at (-10, -10) relative to the container. An insert is also accepted. Neither route should allocate a cell that cannot hold the child.
- evidence: read
- severity: medium
- size: function
- cause: depth zero doubles as the result for a child that fits no level
- confidence: sure

## A lead target can be offered even though its follower snap rejects the remaining cells
- where: packages/guides/src/layout/strategies/followers.ts:61 (wholeDropLandings)
- scenario: Use the existing quadtree test's snap that rejects lists shorter than two, with two free quadrants and a two-member drag whose members need one quadrant each. The follower picks its preferred quadrant from the two free ones. The other quadrant is then offered for the lead because it does not clash with the cached pick. With the lead actually held, the follower sees one target and rejects it. The drag should have no whole-drop target.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/quadtree.test.ts
- size: function
- cause: follower picks reused across different offer lists
- confidence: sure

## A follower snap can reject the unrestricted offer list and accept the list after the lead lands
- where: packages/guides/src/layout/strategies/followers.ts:58 (wholeDropLandings)
- scenario: Configure quadtree with a snap that only accepts an unambiguous single target, for both the lead and follower. Leave two quadrants free and drag two quadrant-sized children. For either possible lead reservation there is exactly one follower offer, but the unrestricted two-target probe rejects, so both possible lead landings are discarded before the lead snap sees them. A probe-aware variant can accept the lead's preferred quadrant when its hit bounds contain the lead probe, while still requiring a single offer when a follower probes the occupied quadrant.
- evidence: read
- severity: low
- size: function
- cause: rejection assumed to remain valid after removing offers
- confidence: sure

## Pack merges distinct zero-gap shelves in its departure fallback
- where: packages/guides/src/layout/strategies/pack.ts:36 (closeShelfGaps)
- scenario: In a 10 × 11 pack with no gap, shelf children sized 10 × 0, 4 × 1, 6 × 1, 4 × 10, and 6 × 10 in that order. Delete the 4 × 1 child. Fresh shelving groups the 6 × 1 with the 4 × 10 and then needs a second 10-unit shelf, so departure takes the fallback. The zero-height first shelf and the next shelf both start at y=0. The fallback identifies them as one shelf and moves the 6 × 1 child from x=4 to x=10, completely outside the container.
- evidence: read
- severity: medium
- size: function
- cause: equal y treated as proof of shared shelf
- confidence: sure

## Pack's reported content extent hides horizontal overflow after a resize
- where: packages/guides/src/layout/strategies/pack.ts:138 (contentExtent)
- scenario: Put an 80-unit-wide child in a 100-unit-wide scroll pack, then narrow the container to 50 units. Shelving fails and the child stays at its stored pose, still reaching 80. The extent reports a width of 50, so containerScroll computes zero horizontal travel and the clipped right side is inaccessible.
- evidence: read
- severity: medium
- size: function
- cause: extent unions vertical reach only
- confidence: sure

## Ordered batch arrivals reject a valid final shelving when the first arrival cannot fit alone
- where: packages/guides/src/layout/strategies/arrivals.ts:24 (rankedIndices)
- scenario: A 10 × 11 reject pack starts with children A=4 × 1, B=6 × 1, C=4 × 10, D=5 × 10 in order. Delete A, leaving B on the first shelf and C and D on the second through the departure fallback. Now insert E=1 × 10 followed by another A in one batch. Every insertion of E alone needs two 10-unit shelves, so the batch is refused before A is considered. The final order A, B, C, D, E fits on shelves of heights 1 and 10.
- evidence: read
- severity: medium
- size: design
- cause: search prunes intermediate sequences that later arrivals can make feasible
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

<!-- done: 6 findings, files read: 11 -->
