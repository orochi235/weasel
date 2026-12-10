## Fractional grid spacing can omit an aligned boundary snap point
- where: packages/guides/src/layout/strategies/snapPoint.ts:62 (buildPoints)
- scenario: With bounds starting at x=0, width 0.6, and grid spacing 0.2, the third spacing should reach the right edge. The quotient rounds below 3, so the loop ends at x=0.4. The strict generated-coordinate check would also reject 3 × 0.2, which rounds just above 0.6.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/snapPoint.ts
- size: function
- cause: strict arithmetic at fractional endpoints
- confidence: sure

## Stub layout lookup resolves inherited object properties as strategies
- where: packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts:105 (makeCtx)
- scenario: Pass an empty layout record and query a container ID of "constructor". The stub returns Object in place of null, so the move code can attempt to call a layout method on it.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
- size: line
- cause: unchecked prototype lookup
- confidence: sure

## Stub scene can give a root node an inherited object property as its parent
- where: packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts:78 (makeScene)
- scenario: Give makeScene a root with ID "constructor" and omit its entry from the parents record. The fallback is supposed to return null for an absent parent, but the stub returns Object as the parent ID.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
- size: line
- cause: unchecked prototype lookup
- confidence: sure

## A slots layout can undo its own ordering when only centerOf is customized
- where: packages/guides/src/layout/strategies/slots.ts:51 (slots)
- scenario: Use rowSlots in a 200-unit container and pass centerOf that reads the left edge. Place z, width 20, at slot x=50 and a, width 180, at slot x=150. The default mapper writes left edges 40 and 60. On the next layout both left edges classify as slot 0, and the ID tie-break moves a ahead of z. The two independent options need compatible defaults or documentation explaining that a custom slotToPose must put the chosen anchor at the slot.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/slots.ts
- size: function
- cause: placement and occupancy use different anchors
- confidence: sure

## A positive gap can make tiles acquire negative sizes on resize
- where: packages/guides/src/layout/strategies/tileCells.ts:57 (tileGridOf)
- scenario: Resize a two-column grid with gap 20 to width 10. Cell width becomes -5, and indexOf rejects the very poses the strategy generates. The layout should handle the insufficient space without emitting negative rectangles or offering unusable drop cells.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileGrid.ts
- size: function
- cause: gap budget exceeds available space
- confidence: sure

## Fractional tile origins can fall outside the cell that generated them
- where: packages/guides/src/layout/strategies/tileCells.ts:68 (tileGridOf.indexOf)
- scenario: A point-pose mapper returning the cell's top-left places a child in column 2 of a 10-column grid of width 1 starting at x=1. rectAt returns x=1.2, but subtracting 1 and dividing by 0.1 rounds just below 2. indexOf treats the point as in column 1 or in a gap, and an outside drag can be offered occupied column 2.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/tileCells.ts
- size: function
- cause: inverse pitch arithmetic disagrees with generated boundaries
- confidence: sure

## Reject-mode drop preview can offer a cell for an arrival the grid will refuse
- where: packages/guides/src/layout/strategies/tileGrid.ts:269 (tileGrid.getDropTargets)
- scenario: A host using the strategy hooks on existing poses supplies a 2×1 reject grid with A in its first cell and B outside the grid. getDropTargets offers the second cell to a new child, but arrive returns null when passed the resulting three-child state. The two hooks should agree that the grid is full.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/tileGrid.ts
- size: line
- cause: preview checks occupancy while arrival checks headcount
- confidence: sure

## A same-container drop can target an occupied tile without a possible swap
- where: packages/guides/src/layout/strategies/tileGrid.ts:106 (computeSwap)
- scenario: Use a 2×1 grid through the move layout dep with A in a gap and B in the second cell. Drag A onto B. Targets include B's cell, computeSwap finds B but returns null because A is in no cell, and commitDrop places A on B without moving B. The strategy should offer only feasible targets or find a valid destination for B.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileGrid.ts
- size: function
- cause: occupied targets are offered without checking the swap source
- confidence: sure

## Large finite tile counts can freeze the first drop preview
- where: packages/guides/src/layout/strategies/tileGrid.ts:128 (offeredCells)
- scenario: Configure a 10,000×10,000 grid for a large canvas and drag a single child into the empty grid. A frame builds an array of 100 million indices and then tries to materialize that many target objects. The UI can hang or exhaust memory before it can select one cell. The strategy needs a bounded preview or a way to select a target without enumerating the grid.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/tileGrid.ts
- size: design
- cause: eager enumeration of the entire grid per drag frame
- confidence: sure

## A snapped tile arrival reapplies its pose mapper to the already placed child
- where: packages/guides/src/layout/strategies/tileGrid.ts:161 (placeArrivals)
- scenario: Use a cellToPose callback that fits a card at its current width minus a fixed inset, keeping it centered in the destination cell. A 40-unit card with an inset of 4 previews and commits at width 36. The scene then calls arrive with that already-placed pose. The callback runs again and shrinks the card to 32, although the arrival contract says to leave a child that already sits where it belongs alone. A direct insert only applies the inset once.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/tileGrid.ts, packages/core/src/layout/types.ts, packages/core/src/core/scene/layoutPass.ts
- size: design
- cause: arrival cannot distinguish an already snapped drop from an unplaced edit
- confidence: sure

## Files read

packages/guides/src/layout/strategies/slots.ts
packages/guides/src/layout/strategies/snapPoint.ts
packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
packages/guides/src/layout/strategies/tileCells.ts
packages/guides/src/layout/strategies/tileGrid.ts

<!-- done: 10 findings, files read: 5 -->
