## Dense snap grids can omit the point under the pointer
- where: packages/guides/src/layout/strategies/snapPoint.ts:99 (getDropTargets)
- scenario: In a 1000-unit-wide container with unit spacing, drag a 300-unit-wide child from its center so its proposed x is 150 and the pointer is at x=300. The grid only emits x=86 through x=214. The nearest snap lands at x=214 or rejects the drop with a small tolerance, although the pointer is exactly on a valid grid point at x=300.
- evidence: read
- severity: medium
- fix: packages/core/src/layout/types.ts, packages/editing/src/actions/move/layout/dropPass.ts
- size: design
- cause: bounded target search uses the pose anchor while snapping uses the pointer probe
- confidence: sure

## Decimal spacing can omit a grid point on the far edge
- where: packages/guides/src/layout/strategies/snapPoint.ts:62 (buildPoints)
- scenario: For bounds starting at x=0 with width 0.3 and grid spacing 0.1, the grid stops at x=0.2. An exact decimal multiple should include the point at x=0.3, as the grid does for exactly representable multiples. Even if the index were included, the far-edge check rejects 3 * 0.1 because it rounds to 0.30000000000000004.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strict floor and far-edge comparison on rounded arithmetic
- confidence: sure

## A mixed-source drop changes a growing grid's pitch before the container grows
- where: packages/guides/src/layout/strategies/tileGrid.ts:268 (getDropTargets)
- scenario: Start with a full 2-column, 1-row growing grid of 50 × 50 cells in a 100 × 50 box. Process a selection whose outside child is placed first in the new row at y=50, followed by a child already in the grid. The move pass adds the first placement to its working children without resizing the box. The inside child's target grid now uses all three children as residents, cutting the box into 25-unit rows. Its target and any swap should still use 50-unit cells. computeSwap makes the same premature pitch calculation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: working child count includes pending overflow when sizing an inside drag
- confidence: sure

## A fixed gap can produce negative tile widths after an ordinary resize
- where: packages/guides/src/layout/strategies/tileCells.ts:57 (tileGridOf)
- scenario: Resize a 2-column grid with a 20-unit gap from 100 units wide to 10. Each cell gets width -5 and the second starts 15 units from the left edge. Resting layout writes those rectangles to the children and drop targeting offers them. The layout should handle the gap consuming all available space without writing inverted rectangles or offering cells beyond the box.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileGrid.ts
- size: function
- cause: gap budget can exceed the container size
- confidence: sure

## A full reject grid can offer a drop that the arrival hook rolls back
- where: packages/guides/src/layout/strategies/tileGrid.ts:269 (getDropTargets)
- scenario: Give a 2 × 1 reject grid two existing children whose centers are both in its first cell, for example by loading an unarranged scene. An outside drag is offered the second cell and the move pass accepts it. The scene arrival hook then rejects the edit because it would have three children. The drop pass should refuse the full grid up front so the preview agrees with the outcome.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drop targets check occupied indices while arrival checks child capacity
- confidence: sure

## Drop target enumeration can exhaust memory on a large sparse tile grid
- where: packages/guides/src/layout/strategies/tileGrid.ts:128 (offeredCells)
- scenario: Start dragging into an empty grid configured with 10,000 rows and 10,000 columns. The strategy synchronously builds an array of 100 million indices and then a target with several objects per index. That can freeze or terminate the host before it can choose a target. The enumeration needs a bound or a way to query cells without materializing the whole grid.
- evidence: read
- severity: low
- fix: packages/core/src/layout/types.ts
- size: design
- cause: eager per-frame enumeration scales with declared capacity
- confidence: sure

## Test fixture lookups interpret prototype properties as scene data
- where: packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts:78 (makeScene)
- scenario: Supply a root with id "constructor", omit its parent from the parents record, and pass an empty layout record to makeCtx. The scene stub reports the inherited Object constructor as its parent, and the layout stub likewise resolves that id to the constructor instead of null. Both lookups should treat omitted keys as missing, allowing tests of ordinary string IDs without bogus parents or strategies.
- evidence: read
- severity: low
- fix:
- size: line
- cause: plain-object lookup includes inherited keys
- confidence: sure

## Cross-container tile drops apply the placement transform twice to the committed pose
- where: packages/guides/src/layout/strategies/tileGrid.ts:161 (placeArrivals)
- scenario: Define cellToPose to spread the cell into the pose and add 90 degrees to the incoming child's rotation. Drag an unrotated child into a free cell. The selected target and commitDrop put it at 90 degrees, then arrive maps that already placed pose through the callback and stores 180 degrees. A drag that is already in its chosen cell should keep the pose computed from the pre-drop pose.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layoutPass.ts
- size: design
- cause: arrival re-applies cellToPose after commitDrop
- confidence: sure

## Positive finite spacing can empty a dense snap grid through index overflow
- where: packages/guides/src/layout/strategies/snapPoint.ts:30 (gridRange)
- scenario: With gridSpacing = 1e-310 and a 100 × 100 container, drag at (50, 50). Both the grid count and the scaled probe overflow to Infinity. gridRange returns two infinite endpoints per axis and the NaN span makes buildPoints return no targets. The documented dense-grid behavior should still offer local points for a positive finite spacing, even if adjacent points round to the same coordinates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: window arithmetic uses an overflowing absolute grid index
- confidence: sure

## Files read

packages/guides/src/layout/strategies/slots.ts
packages/guides/src/layout/strategies/snapPoint.ts
packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
packages/guides/src/layout/strategies/tileCells.ts
packages/guides/src/layout/strategies/tileGrid.ts

<!-- done: 9 findings, files read: 5 -->
