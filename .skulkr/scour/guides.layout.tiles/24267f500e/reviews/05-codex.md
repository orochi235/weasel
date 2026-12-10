## Dense snap grids can omit the point nearest the snap probe
- where: packages/guides/src/layout/strategies/snapPoint.ts:98 (getDropTargets)
- scenario: In a 5,000-unit-wide container with spacing 10, center-grab a 4,000-unit-wide child and drag until its proposed top-left is x=0 and the pointer is x=2000. The offered window ends at x=1280. The default picker snaps to the window's edge, or rejects with a small tolerance, even though the pointer is on a valid grid point.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/dropPass.ts, packages/core/src/layout/types.ts
- size: design
- cause: candidate window and picker use different coordinates
- confidence: sure

## Decimal grid spacing can omit grid points on the far edge
- where: packages/guides/src/layout/strategies/snapPoint.ts:62 (buildPoints)
- scenario: A container at x=0 with width 0.3 and spacing 0.1 offers x=0, 0.1 and 0.2, but omits the third interval endpoint at x=0.3. The rounded ratio is 2.9999999999999996, and even allowing index 3 would hit the strict edge check because multiplying it out gives 0.30000000000000004.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strict floating-point boundary checks
- confidence: sure

## Move test fixtures resolve inherited object properties as layouts and parents
- where: packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts:105 (makeCtx), packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts:78 (makeScene)
- scenario: Use an empty layout map for a container with the valid id `toString`. The stub returns Object.prototype.toString as the strategy instead of null. With an omitted parent entry, the same lookup in makeScene assigns that function as the node's parent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited property lookup
- confidence: sure

## Resizing a row of slots can reverse the existing order
- where: packages/guides/src/layout/strategies/slots.ts:63 (slots, order)
- scenario: In a width-100 row, put z in the first slot at x=25 and a in the second at x=75. Resize to width 40 from the right. Both old centers are nearest the new slot at x=30, so the id tiebreak puts a first and z second. Resizing should re-space the existing sequence.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/sequence.ts, packages/core/src/layout/types.ts, packages/core/src/core/scene/layoutPass.ts
- size: design
- cause: old poses ranked against new slot positions
- confidence: sure

## Shrinking a tile grid can move children to different cells
- where: packages/guides/src/layout/strategies/tileGrid.ts:259 (tileGrid, childPoses)
- scenario: In a width-100 two-column grid, put B in the left cell and A in the right. Resize from the right to width 40. B's old center at x=25 is now in the right cell, and A's old center at x=75 is outside. The layout assigns B to the right and fills the left with A, although no child left and both original cell indices still exist.
- evidence: read
- severity: medium
- fix: packages/core/src/layout/types.ts, packages/core/src/core/scene/layoutPass.ts
- size: design
- cause: old poses classified using resized cell pitch
- confidence: sure

## An arrival can change the pitch mid-drop for a resident in the same selection
- where: packages/guides/src/layout/strategies/tileGrid.ts:268 (tileGrid, getDropTargets), packages/guides/src/layout/strategies/tileGrid.ts:97 (computeSwap)
- scenario: Drop a selection containing a root node followed by a resident of a full 100×50, two-column, one-row growing grid. The root is offered a second row at y=50, then the resident is offered two 25-unit rows inside the still-50-unit container. A resident placed into the upper half commits at half height. The arrival pass grows the container using the original 50-unit pitch and only places the newcomer, leaving the resident at the wrong size.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/dropPass.ts, packages/core/src/layout/types.ts
- size: design
- cause: pending arrivals counted as already sized for resident placement
- confidence: sure

## A gap larger than the available space produces inverted tiles
- where: packages/guides/src/layout/strategies/tileCells.ts:57 (tileGridOf)
- scenario: Shrink a two-column grid with gap 20 to width 10. Its cells have width -5 and the second starts at x=15, past the container. Drop targets use those inverted rectangles, and occupancy cannot recognize an ordinary child in either cell. The grid should offer valid cells or decline placement when the spacing cannot fit.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileGrid.ts
- size: function
- cause: cell dimensions computed without checking available space
- confidence: sure

## Tile occupancy and containment disagree at some shared edges
- where: packages/guides/src/layout/strategies/tileCells.ts:69 (tileGridOf, indexOf)
- scenario: A width-1 grid at x=1000 with 10 columns has a cell starting at x=1000.4. At that exact coordinate, the default snap sees the fifth cell's inclusive left edge and the fourth cell's exclusive right edge. Occupancy subtracts x=1000 first, yielding about 0.399999999999977, and classifies the point in the fourth cell. An insertion with that center and a drag probed there can choose different cells.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inconsistent floating-point coordinates at cell edges
- confidence: sure

## A seated tile's custom pose mapping runs again on arrival
- where: packages/guides/src/layout/strategies/tileGrid.ts:161 (placeArrivals)
- scenario: Use cellToPose to fill the tile and rotate the incoming child 90 degrees relative to its pre-drop rotation. Drag a zero-rotation child into an empty grid. The target and drop op give it 90 degrees. The arrival pass finds it already in its free cell, then maps its committed pose again and sets it to 180 degrees. A direct insertion applies the mapper once.
- evidence: read
- severity: medium
- fix: packages/core/src/layout/types.ts, packages/core/src/core/scene/layoutPass.ts
- size: design
- cause: placed drops indistinguishable from unplaced edits
- confidence: sure

## Scrolling extent can exclude occupied overflow rows
- where: packages/guides/src/layout/strategies/tileGrid.ts:320 (tileGrid, contentExtent)
- scenario: Query the scrolling extent of a 2×2, 100-unit-tall grid containing a single child at y=150 with height 50, for example when the scroll layout is resolved for pre-positioned scene content. The method reports height 100 from the child count, so the host cannot scroll to the occupied fourth row. The extent needs to reach y=200.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: extent derived from count instead of occupied cells
- confidence: sure

## Large finite tile counts can exhaust memory when a drag enumerates the grid
- where: packages/guides/src/layout/strategies/tileGrid.ts:128 (offeredCells)
- scenario: Configure a sparse 10,000×10,000 grid, then drag one child over it. The accepted options cause the strategy to build nearly 100 million cell indices and then a target object for each. An ordinary drag can freeze or exhaust the host, even when the container holds no children.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unbounded enumeration of declared capacity
- confidence: sure

## Files read

packages/guides/src/layout/strategies/slots.ts
packages/guides/src/layout/strategies/snapPoint.ts
packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
packages/guides/src/layout/strategies/tileCells.ts
packages/guides/src/layout/strategies/tileGrid.ts

<!-- done: 11 findings, files read: 5 -->
