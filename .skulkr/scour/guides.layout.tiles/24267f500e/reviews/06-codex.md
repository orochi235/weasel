## Multi-item swaps can move two residents into the same cell
- where: packages/guides/src/layout/strategies/tileDrop.ts:76 (displacedBy)
- scenario: In a four-cell row, drag two children whose original centers are both in cell 0 onto residents in cells 1 and 2. The vacated list is [0, 0]; both residents are assigned cell 0 even though cell 3 is free. The same code can send a displaced resident into a cell still occupied by an unselected sibling if a selected child originally shared it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: vacated cells are neither deduplicated nor checked against remaining residents
- confidence: sure

## Overflow drops omit free cells that an arrival can use
- where: packages/guides/src/layout/strategies/tileDrop.ts:34 (tileDropOf)
- scenario: In a full 2×1 scroll grid with 100×100 bounds, offer one outside child at a probe near (75, 150) in the second column of the next row. Drop enumeration only offers cell 2 at (25, 150); an arrival at the same location can use cell 3. Both cells belong to the second row reported by the grid's overflow extent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overflow drop capacity counts individual children instead of whole lines
- confidence: sure

## Centered arrivals skip cell sizing
- where: packages/guides/src/layout/strategies/tileGrid.ts:89 (placeArrivals)
- scenario: Insert a 20×20 rectangle at (40, 40) into an empty 100×100 single-cell grid. Its center equals the center of the mapped 100×100 rectangle, so arrive returns no pose update. A drop into the same cell writes the entire cell rect. The same shortcut drops custom cellToPose changes that preserve the center.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: center equality used as full pose equality
- confidence: sure

## A custom tile snap can get a different candidate set than the drop contract specifies
- where: packages/guides/src/layout/strategies/tileDrop.ts:103 (tileDropTargets)
- scenario: In an empty four-cell row, use a density-sensitive snap that chooses the nearest cell when offered four cells and the last cell when offered three. With probes centered in cells 0 and 1, a two-member drop picks cell 0 for the lead and reuses cell 1 for the follower. The snap would choose cell 3 for the follower if called with the three cells left after the lead took cell 0.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/followers.ts
- size: function
- cause: cached follower picks assume removing an unpicked candidate cannot affect the snap
- confidence: sure

## Zero-pitch tiles cannot recognize their own poses
- where: packages/guides/src/layout/strategies/tileCells.ts:66 (lineAt)
- scenario: Collapse a gapless one-column, two-row grid to zero width during resize, then drag an existing child onto the other row. Both children were placed at the grid's x coordinate, but indexing those poses divides 0 by 0. The destination resident is invisible to displacement, and the offered swap stacks the dragged child in the resident's row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero pitch passes through index division
- confidence: sure

## Collapsing a slot row erases its existing order
- where: packages/guides/src/layout/strategies/slots.ts:68 (order)
- scenario: Swap children so b is before a in a default horizontal row, resize the container to zero width, then widen it again. The collapse puts both centers on the same slot coordinate. On expansion both read as slot 0 and the ID tiebreak puts a before b, losing the prior swap during a resize that promises to preserve sequence.
- evidence: read
- severity: low
- fix:
- size: design
- cause: order is reconstructed solely from coincident slot positions
- confidence: sure

## Files read

packages/guides/src/layout/strategies/slots.ts
packages/guides/src/layout/strategies/snapPoint.ts
packages/guides/src/layout/strategies/testing/drops.ts
packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
packages/guides/src/layout/strategies/tileCells.ts
packages/guides/src/layout/strategies/tileDrop.ts
packages/guides/src/layout/strategies/tileGrid.ts
<!-- done: 6 findings, files read: 7 -->
