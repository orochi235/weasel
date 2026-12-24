## Overlapping sibling regions draw two lattices where hover selects one
- where: packages/guides/src/grid/layer.ts:102 (createGridLayer)
- scenario: Two overlapping sibling boxes have pitches 10 and 15. The earlier box's lines remain visible under the later box's grid, while regionAt gives the overlap to the later box. With spacing null on the later box, hover reports no grid but the earlier lattice still shows through. The later region should replace the earlier lattice throughout the overlap.
- evidence: read
- severity: medium
- size: function
- cause: region clips omit later sibling subtrees
- confidence: sure

## Rotated region lines can draw past explicit grid bounds
- where: packages/guides/src/grid/layer.ts:198 (regionLattice)
- scenario: A 45-degree box region crosses the right edge of a page supplied through bounds. The inverse-transformed page rectangle's bounding box includes points beyond the page edge. Lines at those points survive the region outline clip and show on the canvas past the page.
- evidence: read
- severity: medium
- size: function
- cause: local bounding box substitutes for the world-space clip
- confidence: sure

## Cell highlight spills outside polygonal regions
- where: packages/guides/src/grid/pointToGridCell.ts:58 (pointToGridCell)
- scenario: A supported custom outlineOf returns a triangle with corners (0,0), (100,0), (0,100). With pitch 50 and a pointer at (65,10), the returned cell box includes (90,40), which lies outside the region. The documented highlight pairing fills the whole box, including part of the surrounding lattice.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/pointToGridCell.ts, packages/guides/src/grid/cellHighlight.ts, packages/guides/src/grid/useGridCellHover.ts
- size: design
- cause: polygon reduced to a bounding rectangle for highlight
- confidence: sure

## A child crossing a concave boundary can leave root lines in its overhang
- where: packages/guides/src/grid/layer.ts:153 (holesIn)
- scenario: A custom U-shaped parent outline has a rectangular child bridging its two arms. All four child corners are inside the arms, but the child's middle is over the notch. The root lattice remains visible through the child's grid in the notch because only the parent became a root hole.
- evidence: read
- severity: low
- size: function
- cause: vertex containment used as polygon containment
- confidence: sure

## Pointer capture lets the highlight track cells outside the canvas
- where: packages/guides/src/grid/useGridCellHover.ts:93 (useGridCellHover refresh)
- scenario: Attach the hook to the same canvas that owns a drag via the routing pointer session's setPointerCapture. Drag beyond the right edge. Captured pointermove events still reach the canvas and the ordinary leave transition is delayed until capture ends. clientToCanvas maps the out-of-bounds coordinate, and the root lattice returns another cell, even though the hook promises null outside the element.
- evidence: read
- severity: medium
- size: function
- cause: pointer delivery treated as proof of containment
- confidence: sure

## Fractional accent counts add lines between grid lines
- where: packages/guides/src/grid/lattice.ts:77 (lattice)
- scenario: Set pitch 20 and accentEvery 2.5 using GridLayerOptions. At normal zoom the grid draws an accent at 50 between the cell lines at 40 and 60. Nothing in the options rejects the fractional count, but the option styles existing cell lines and the snap source has no line at 50. The API should reject or normalize the count consistently.
- evidence: read
- severity: low
- fix: packages/guides/src/grid/lattice.ts, packages/guides/src/grid/layer.ts
- size: design
- cause: fractional count used to define an independent accent lattice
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
