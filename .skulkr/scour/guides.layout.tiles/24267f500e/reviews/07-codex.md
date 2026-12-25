## A centered insert keeps the wrong tile dimensions
- where: packages/guides/src/layout/strategies/tileGrid.ts:89 (placeArrivals)
- scenario: Insert a 20×20 rectangle centered in an empty 100×100 cell. The mapped rectangle fills the cell, but the centers agree, so arrival emits no pose update and leaves the child at 20×20. An offset insert receives the full cell pose.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileGrid.ts
- size: function
- cause: center equality used as pose equality
- confidence: sure

## External drops omit free cells in the newly opened overflow line
- where: packages/guides/src/layout/strategies/tileDrop.ts:34 (tileDropOf)
- scenario: Fill a two-column, one-row growing grid and drag in a third child with its probe at the second column of the next row. The preview only offers index 2, the first column. Inserting at the same point through arrive can choose index 3, because it makes the entire new row available. The same mismatch occurs with scroll overflow.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileDrop.ts
- size: line
- cause: drop capacity extends by child count instead of whole lines
- confidence: sure

## A swap can displace two residents into the same vacated cell
- where: packages/guides/src/layout/strategies/tileDrop.ts:76 (displacedBy)
- scenario: Start a 4×1 grid with two selected children piled in cell 0 and residents in cells 1 and 2, with cell 3 free. Drop the selected children on cells 1 and 2. Both residents are assigned cell 0 because both origin poses produce the same vacated index. One resident should use cell 3. The same calculation can also assign a displaced resident a vacated index that still contains an unselected child.
- evidence: read
- severity: medium
- fix: packages/guides/src/layout/strategies/tileDrop.ts
- size: function
- cause: vacated indices are used without deduplication or occupancy checks
- confidence: sure

## Collapsing a grid axis can erase the cell order on the other axis
- where: packages/guides/src/layout/strategies/tileCells.ts:66 (lineAt)
- scenario: Resize a one-row grid with zero gap to height zero, then expand it again. A child placed on the collapsed row has its center at the row origin. Looking up that row divides 0 by 0 and returns null, so every child is treated as a stray and assigned by ID on expansion. The column order and gaps should survive because each column still has a distinct position.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/tileCells.ts
- size: function
- cause: zero pitch has no origin case
- confidence: sure

## A custom tile snap can lose a valid group landing before the lead is reserved
- where: packages/guides/src/layout/strategies/tileDrop.ts:103 (tileDropTargets)
- scenario: Give a three-cell grid a custom snap that picks the nearest cell when two cells are offered and otherwise rejects, such as a policy requiring a choice between two eligible lanes. Drag two members into the empty grid. The follower sees three cells in the preliminary pass and rejects, so no lead targets are offered. With any lead cell reserved, the follower would see two cells and accept.
- evidence: read
- severity: low
- fix: packages/guides/src/layout/strategies/followers.ts, packages/guides/src/layout/strategies/tileDrop.ts
- size: design
- cause: candidate pruning assumes snap acceptance and preference survive removal of alternatives
- confidence: sure

## Files read

packages/guides/src/layout/strategies/slots.ts
packages/guides/src/layout/strategies/snapPoint.ts
packages/guides/src/layout/strategies/testing/drops.ts
packages/guides/src/layout/strategies/testing/moveLayoutStubs.ts
packages/guides/src/layout/strategies/tileCells.ts
packages/guides/src/layout/strategies/tileDrop.ts
packages/guides/src/layout/strategies/tileGrid.ts

<!-- done: 5 findings, files read: 7 -->
