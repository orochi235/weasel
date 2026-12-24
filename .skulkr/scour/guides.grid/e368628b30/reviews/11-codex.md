## Rotated region lines escape the grid bounds
- where: packages/guides/src/grid/layer.ts:100 (createGridLayer)
- scenario: A rotated container straddles the edge of a bounded page. The page rectangle becomes a larger axis-aligned box in container coordinates. The region's commands are clipped to its outline alone, so lines in that extra area paint outside the page.
- evidence: read
- severity: medium
- size: function
- cause: missing world bounds clip on region commands
- confidence: sure

## Overlapping sibling grids both paint in the overlap
- where: packages/guides/src/grid/layer.ts:102 (createGridLayer)
- scenario: Put two overlapping containers with different grid pitches on the canvas. Both sets of lines remain visible in the overlap, while regionAt and hover select only the later container. The earlier grid also remains visible inside a later sibling with spacing null, where hover reports no grid.
- evidence: read
- severity: medium
- size: function
- cause: region clipping excludes descendants but ignores later siblings
- confidence: sure

## Cell highlight spills outside a nonrectangular grid region
- where: packages/guides/src/grid/cellHighlight.ts:31 (createCellHighlightLayer)
- scenario: Supply a triangular world-aligned GridRegion with vertices (0,0), (100,0), (0,100) and pitch 20. Hover at (45,45). The cell from (40,40) to (60,60) is filled past the diagonal, although the grid layer clips its lines to the triangle.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/pointToGridCell.ts, packages/guides/src/grid/useGridCellHover.ts
- size: design
- cause: cell data carries a bounding rectangle without the region clip
- confidence: sure

## Hover persists when the element moves away from a stationary pointer
- where: packages/guides/src/grid/useGridCellHover.ts:95 (useGridCellHover)
- scenario: Scroll a canvas out from under the pointer and repaint before a pointer leave event arrives. Converting the stored client coordinates still produces local coordinates, and refresh selects an off-element world cell on an unbounded grid. getCell should return null while the pointer is outside.
- evidence: read
- severity: low
- size: function
- cause: refresh converts the saved point without checking element containment
- confidence: likely

## Panning changes which explicit grid lines survive thinning
- where: packages/guides/src/grid/lattice.ts:87 (lattice)
- scenario: At unit zoom with explicit x lines at 0, 3, 6, 9 and a viewport starting at 0, the 4px spacing rule keeps 0 and 6. Pan the viewport origin to 2 so the padded viewport excludes 0. The same spacing rule now keeps 3 and 9, dropping 6 even though it remains visible at the same zoom. An uneven grid's retained lines should stay anchored when panning.
- evidence: read
- severity: low
- size: function
- cause: thinning starts at the first viewport candidate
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
<!-- done: 5 findings, files read: 13 -->
