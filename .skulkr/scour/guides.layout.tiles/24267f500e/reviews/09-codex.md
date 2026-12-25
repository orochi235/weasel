## An insert centered on a tile keeps its original size
- where: packages/guides/src/layout/strategies/tileGrid.ts:89 (placeArrivals)
- scenario: Insert a 10×10 rectangle at (20,20) into an empty 50×50 single-cell grid. The default cell mapper produces a 50×50 rectangle at (0,0), but both centers are (25,25), so the arrival writes no pose. A drag into the same cell fills it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layoutPass.ts, packages/core/src/layout/types.ts if explicit drop provenance is needed to preserve the single application of custom mappers
- size: design
- cause: matching centers are treated as proof of a committed drop
- confidence: sure

## New overflow rows expose fewer drop targets than arrival cells
- where: packages/guides/src/layout/strategies/tileDrop.ts:34 (tileDropOf)
- scenario: Fill a 2×1 scrolling grid, then bring a third tile toward the right-hand cell of the next row. A direct arrival can take that right-hand cell, but getDropTargets only offers the left-hand one. The right-hand cell becomes available for an internal drag immediately after the third tile joins.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileCells.ts if the slot-count calculation is shared
- size: line
- cause: drop capacity stops at child count instead of the end of the new line
- confidence: sure

## A follower can land on a cell the custom snap would skip
- where: packages/guides/src/layout/strategies/tileDrop.ts:103 (tileDropTargets)
- scenario: In an empty three-cell row, drop two newcomers with a custom snap that takes the second candidate when there are at least two, otherwise the first. For the lead offer at cell 0, the follower should get cell 2 from the remaining candidates [1, 2]. The strategy stores the follower's pick from [0, 1, 2], cell 1, because cell 0 does not directly clash with that pick. A caller that selects the lead's cell-0 offer sees the wrong follower landing in preview and commit.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/followers.ts
- size: function
- cause: assuming removing an unpicked candidate preserves every custom snap decision
- confidence: sure

## A collapsed single-track axis erases cell identity on the other axis
- where: packages/guides/src/layout/strategies/tileCells.ts:67 (lineAt)
- scenario: Lay out a one-column, two-row grid with Z above A. Resize its width to zero and then restore the width. Reading the collapsed grid computes 0/0 for the only column, so both children read as strays and are reassigned by ID, putting A above Z even though both row centers still unambiguously identify their cells.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/tileGrid.ts if collapsed-track handling is exposed at the strategy level
- size: function
- cause: division by zero pitch for a collapsed track
- confidence: sure

## Files read

packages/guides/src/layout/strategies/slots.ts
packages/guides/src/layout/strategies/snapPoint.ts
packages/guides/src/layout/strategies/testing/drops.ts
packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
packages/guides/src/layout/strategies/tileCells.ts
packages/guides/src/layout/strategies/tileDrop.ts
packages/guides/src/layout/strategies/tileGrid.ts

<!-- done: 4 findings, files read: 7 -->
