## Decimal grid spacing can omit a point on the container edge
- where: packages/guides/src/layout/strategies/snapPoint.ts:62 (buildPoints)
- scenario: A grid spanning x = 0 through 0.3 with spacing 0.1 offers x = 0, 0.1, and 0.2. The intended grid line at 0.3 disappears because Math.floor(0.3 / 0.1) is 2. Rounding the index alone would still drop it at the far-edge check because 3 * 0.1 is 0.30000000000000004.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exact floor and edge comparisons on floating-point grid coordinates
- confidence: sure

## A layout stub map returns inherited properties as strategies
- where: packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts:105 (makeCtx)
- scenario: Use a plain object such as {} to supply no layouts and give a test container the id "constructor". The stub returns Object instead of null, so a caller invoking the returned strategy's getDropTargets gets a TypeError.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked prototype lookup
- confidence: sure

## A container resized below its grid gaps gets negative-sized children
- where: packages/guides/src/layout/strategies/tileCells.ts:57 (tileGridOf)
- scenario: Put two children in a two-column grid with gap 20, then resize the parent from width 100 to width 10. The layout pass computes cell widths of -5 and writes those widths into both poses. The first cell also fails its own occupancy test. An arrangement whose gaps no longer fit needs to keep child sizes valid or decline to place them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gap budget subtracted without checking available space
- confidence: sure

## A mixed selection can change the pitch midway through a growing-grid drop
- where: packages/guides/src/layout/strategies/tileGrid.ts:268 (getDropTargets)
- scenario: Drop a selection containing a root child B followed by resident A onto a full 1×1 grow grid of height 100. The move action places B in the provisional row at y=100 before querying A. The query for A treats both working children as already sized into the old bounds, so its targets now have height 50. If A takes the target at y=50, the arrival pass grows the box to height 200 and places B at the original pitch, but leaves A at y=50 with height 50. The resident and arriving child should both use the original 100-unit pitch throughout the drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: provisional arrivals counted as sized residents for internal placements and swaps
- confidence: sure

## Large declared tile counts can hang drop enumeration
- where: packages/guides/src/layout/strategies/tileGrid.ts:128 (offeredCells)
- scenario: A data-driven grid configured with 100,000 columns and 100,000 rows accepts both finite numbers, then enumerates ten billion cells on the first drag over it, even if empty. This blocks the UI and runs out of memory. Counts above the safe integer range also make the loop counter stop advancing if iteration gets that far. The strategy needs a practical finite limit or bounded target generation.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/tileCells.ts
- size: design
- cause: unbounded eager enumeration of the declared cell count
- confidence: sure

## An internal drop can put two children in one occupied cell when the dragged child has no source cell
- where: packages/guides/src/layout/strategies/tileGrid.ts:105 (computeSwap)
- scenario: Give a 2×1 grid a gap and call the strategy with resident A centered in the gap and B in the first cell. An internal drag of A offers B's cell. Picking it makes computeSwap return null because A has no source cell, yet commitDrop moves A directly onto B. The preview leaves B in place and a later resting pass can assign the contested cell by id, so the dragged child can lose its chosen cell. The target should either be unavailable or displace B to a free cell.
- evidence: read
- severity: low
- fix:
- size: function
- cause: occupied targets offered without a valid source cell for the swap
- confidence: sure

## Files read

packages/guides/src/layout/strategies/slots.ts
packages/guides/src/layout/strategies/snapPoint.ts
packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
packages/guides/src/layout/strategies/tileCells.ts
packages/guides/src/layout/strategies/tileGrid.ts

<!-- done: 6 findings, files read: 5 -->
