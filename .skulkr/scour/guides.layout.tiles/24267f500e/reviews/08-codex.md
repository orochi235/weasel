## A collapsed ring loses the order established by a slot drop
- where: packages/guides/src/layout/strategies/slots.ts:68 (slots order)
- scenario: Use four children on a 100 × 40 ring with inset 20. The built-in ring collapses vertically, putting slots 0 and 2 at the same center to working precision. Drop a child into that pair, then resize the container tall enough to reopen the ring. The order is reconstructed from indistinguishable centers and IDs, so the children can reopen in the opposite order from the accepted drop.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/arrangements.ts
- size: design
- cause: coincident slots have no recoverable occurrence identity
- confidence: sure

## Centered arrivals skip required cell sizing
- where: packages/guides/src/layout/strategies/tileGrid.ts:89 (placeArrivals)
- scenario: Insert a 20 × 20 rectangle at (40,40) into an empty 100 × 100 one-cell tile grid. The default mapper returns the whole 100 × 100 cell, but both poses center at (50,50), so arrive leaves the inserted rectangle at 20 × 20. Inserting it slightly off center applies the cell size.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileGrid.ts
- size: function
- cause: center equality substitutes for pose equality
- confidence: sure

## Overflow drops omit free cells that ordinary arrivals can use
- where: packages/guides/src/layout/strategies/tileDrop.ts:34 (tileDropOf)
- scenario: Fill both cells of a 2-column, 1-row scroll grid, then bring one rectangle to the second column of the next row. Direct reparenting can use cell 3 because arrive offers the full second row. The equivalent drop only offers cell 2 and snaps the rectangle to the first column, even though cell 3 is free at the same pitch.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileDrop.ts
- size: line
- cause: drop capacity counts individual children while arrival capacity rounds to whole lines
- confidence: sure

## Internal swaps can put a displaced tile on top of a remaining tile
- where: packages/guides/src/layout/strategies/tileDrop.ts:76 (displacedBy)
- scenario: Call the strategy on a three-cell grid whose input poses put dragged A and resident B in cell 0 and resident C in cell 1. Drop A on C. Cell 0 is counted as vacated even though B stays there, so C is sent on top of B while cell 2 is free. The drop should move C into the genuinely empty cell. Stacked input poses are explicitly accounted for in tileDropOf.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileDrop.ts
- size: function
- cause: vacated indices are collected before resident occupancy and can also repeat
- confidence: sure

## A custom snap can reject a whole drop before the follower sees its actual choices
- where: packages/guides/src/layout/strategies/tileDrop.ts:102 (tileDropTargets)
- scenario: Supply a typed snap that accepts only a single unambiguous candidate within its tolerance. On an empty two-cell grid, put the lead probe inside tolerance of only cell 0 and the follower probe within tolerance of both cells. With the lead holding 0, the follower has exactly one candidate and can land in 1. The strategy tests the follower against both unreserved cells first and returns no lead targets.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/followers.ts
- size: function
- cause: follower preflight assumes removing candidates cannot turn rejection into acceptance
- confidence: sure

## A zero-width grid loses row assignments even when the rows still have height
- where: packages/guides/src/layout/strategies/tileCells.ts:66 (lineAt)
- scenario: In a one-column, two-row grid with default gap, swap two tiles so their IDs run in reverse order. Resize the container to width zero while keeping positive height, then widen it again. Reading the collapsed grid computes 0/0 on the column axis, so both tiles are treated as outside the grid and assigned rows by ID even though their vertical positions still distinguish the rows.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileCells.ts
- size: function
- cause: zero pitch bypasses the zero-size cell containment rule
- confidence: sure

## Reject grids lay out existing excess children beyond their declared capacity
- where: packages/guides/src/layout/strategies/tileCells.ts:190 (settleTiles)
- scenario: Give an existing group with two children a one-cell reject grid, or replace its two-cell layout with that strategy. Resting layout calls settleTiles without an arrival to reject. It assigns the second child index 1 after filling index 0, placing it outside the container even though the strategy declares only one usable cell. The same grid refuses the equivalent over-capacity arrival.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileCells.ts, packages/guides/src/layout/strategies/tileGrid.ts
- size: design
- cause: the fallback placement loop does not stop at the grid capacity
- confidence: sure

## Files read

packages/guides/src/layout/strategies/slots.ts
packages/guides/src/layout/strategies/snapPoint.ts
packages/guides/src/layout/strategies/testing/drops.ts
packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
packages/guides/src/layout/strategies/tileCells.ts
packages/guides/src/layout/strategies/tileDrop.ts
packages/guides/src/layout/strategies/tileGrid.ts

<!-- done: 7 findings, files read: 7 -->
