## Rotated region grids can draw beyond the configured bounds
- where: packages/guides/src/grid/layer.ts:198 (regionLattice)
- scenario: Put a 45-degree rotated grid region across the edge of a page supplied by `bounds`. Inverse-transforming the page rectangle and taking its local bounding box includes points outside the page. The resulting lines are clipped to the region outline only, so the portion of the region outside the page can still show grid lines.
- evidence: read
- severity: medium
- size: function
- cause: local bounding box used without a final world bounds clip
- confidence: sure

## A child crossing a concave parent's notch leaves root grid lines beneath its grid
- where: packages/guides/src/grid/layer.ts:153 (holesIn)
- scenario: Supply a U-shaped custom region outline and a rectangular child bridging its notch, with all four child vertices in the two arms. The child grid draws across the notch and regionAt chooses the child there, but the root is cut only around the U-shape because the child has no outside vertex. Root and child grid lines both show in the notch.
- evidence: read
- severity: low
- size: function
- cause: vertex containment treated as polygon containment
- confidence: sure

## Cell highlights spill outside nonrectangular region outlines
- where: packages/guides/src/grid/pointToGridCell.ts:59 (pointToGridCell)
- scenario: Use a triangular region supplied by sceneGridRegions' outlineOf and hover a cell that straddles its diagonal edge. The cell is trimmed to the outline's bounding rectangle, and createCellHighlightLayer fills that rectangle without the outline clip. The highlight covers space where the active region grid does not draw.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/cellHighlight.ts
- size: design
- cause: cell carries a bounding rectangle without the owning region clip
- confidence: sure

## Fractional accent and subdivision counts draw lines between their intended grid positions
- where: packages/guides/src/grid/lattice.ts:72 (lattice)
- scenario: With pitch 20 and accentEvery 2.5, a numeric settings field can produce an accent at 50, which is between cell lines at 40 and 60 and cannot be snapped to. A subdivisions value of 2.5 likewise draws minor lines at 8, 16, and 24, dividing successive cells differently. The options accept these values even though they describe counts of cells or divisions.
- evidence: read
- severity: low
- fix: packages/guides/src/grid/layer.ts
- size: design
- cause: unvalidated counts used as lattice pitch ratios
- confidence: sure

## A later overlapping no-grid region fails to hide the earlier grid
- where: packages/guides/src/grid/layer.ts:98 (createGridLayer)
- scenario: Overlap two sibling containers, giving the first pitch 10 and the later one `spacing: null`. In their overlap, regionAt selects the later container and pointToGridCell returns null, but the earlier container's lines remain visible. The earlier lattice is clipped against its descendants only, and the later container emits no commands.
- evidence: read
- severity: medium
- size: design
- cause: sibling paint order does not mask earlier lattices
- confidence: sure

## Hover can keep highlighting after the canvas moves away from a stationary pointer
- where: packages/guides/src/grid/useGridCellHover.ts:95 (useGridCellHover)
- scenario: Hover a canvas in a scrollable page, then scroll it away from the pointer and redraw before a leave event is delivered. getCell reprojects the saved client point even when it is outside the element's new rectangle. On an unbounded grid this returns another cell, and the hook can report a hovered cell outside the element.
- evidence: read
- severity: low
- size: function
- cause: reprojection omits an element bounds check
- confidence: sure

## Files read

packages/guides/src/grid/axes.ts
packages/guides/src/grid/cellHighlight.ts
packages/guides/src/grid/fit.ts
packages/guides/src/grid/gridColors.ts
packages/guides/src/grid/index.ts
packages/guides/src/grid/lattice.ts
packages/guides/src/grid/layer.ts
packages/guides/src/grid/pointToGridCell.ts
packages/guides/src/grid/preset.ts
packages/guides/src/grid/reading.ts
packages/guides/src/grid/regions.ts
packages/guides/src/grid/roundToCell.ts
packages/guides/src/grid/useGridCellHover.ts

<!-- done: 6 findings, files read: 13 -->
