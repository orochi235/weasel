## Reversed intervals can return a periodic grid line
- where: packages/guides/src/grid/axes.ts:128 (linesIn)
- scenario: Ask for periodic lines from 10.000000001 to 10 at pitch 10 and offset 0. The two endpoint tolerances admit the line at 10 even though the intersection is empty. An empty interval should return no lines regardless of pitch.
- evidence: read
- severity: low
- fix: packages/guides/src/grid/axes.ts
- size: line
- cause: tolerance applied before checking interval order
- confidence: sure

## Rotated and skewed regions can draw beyond explicit bounds
- where: packages/guides/src/grid/layer.ts:198 (regionLattice)
- scenario: Draw a rotated region crossing the edge of a page supplied by bounds, with canvas space visible beyond the page. The inverse-transformed page bounding box includes points outside the page, and the emitted world clip uses only the region outline. Lines show on the visible area outside the page where the bounds should stop them.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/layer.ts
- size: function
- cause: conservative local bounds used without a world-space bounds clip
- confidence: sure

## Overlapping siblings draw both grids where hit testing selects the later one
- where: packages/guides/src/grid/layer.ts:102 (createGridLayer)
- scenario: Two overlapping siblings use pitches of 20 and 30. The overlap displays lines from both grids while regionAt selects the later sibling. If the later sibling explicitly uses null spacing, the overlap still displays the earlier grid even though the selected region has no grid.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/layer.ts
- size: design
- cause: sibling paint order lacks exclusion clips
- confidence: sure

## A child spanning a concave notch leaves the outer grid underneath
- where: packages/guides/src/grid/layer.ts:153 (holesIn)
- scenario: Give a U-shaped parent a rectangular child that bridges the notch with all four corners inside the arms. The child draws and wins hit testing across the notch, but the root still draws there because holesIn tests only child vertices. The root should be cut out beneath the child's entire outline.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/layer.ts
- size: function
- cause: vertex containment treated as polygon containment
- confidence: sure

## A clipped cell preview fills beyond the region's polygon
- where: packages/guides/src/grid/pointToGridCell.ts:58 (pointToGridCell)
- scenario: Give sceneGridRegions a triangular outline, hover inside it near the diagonal, and pass the cell to createCellHighlightLayer as documented. The cell is cut to the outline's bounding box and the overlay paints the entire resulting rectangle, including the part outside the triangle where the region's grid is clipped away.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/pointToGridCell.ts, packages/guides/src/grid/cellHighlight.ts
- size: design
- cause: cell carries rectangular bounds without the outline clip
- confidence: sure

## Pointer capture keeps the hover active outside the element
- where: packages/guides/src/grid/useGridCellHover.ts:95 (useGridCellHover)
- scenario: Attach the hook to an editor canvas that captures the pointer during a drag. Move the captured pointer outside the canvas. Pointer moves still reach the canvas and pointerleave is suppressed during capture. Client-to-canvas conversion returns out-of-bounds coordinates and an unbounded grid reports a cell, even though the hook promises null outside the element.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/useGridCellHover.ts
- size: function
- cause: event delivery treated as proof of containment
- confidence: sure

## A touch ending can clear a mouse hover
- where: packages/guides/src/grid/useGridCellHover.ts:141 (listen)
- scenario: Park a mouse over a grid on a touchscreen laptop, then tap the same canvas with a finger. The touch pointerleave after the tap clears the shared cell and last mouse position. The mouse remains inside the canvas, but the highlight stays cleared until it moves again.
- evidence: read
- severity: low
- fix: packages/guides/src/grid/useGridCellHover.ts
- size: function
- cause: leave and cancel ignore which pointer owns the hover
- confidence: sure

## A distant region changes clipping at the root bounds
- where: packages/guides/src/grid/layer.ts:94 (createGridLayer)
- scenario: Use page bounds with a grid line centered on the page's left edge and the page fully visible. Without regions the stroke extends half its width beyond the page. Add one region elsewhere and the page outline clip trims the same stroke. The page bounds should clip consistently in both cases.
- evidence: read
- severity: low
- fix: packages/guides/src/grid/layer.ts
- size: function
- cause: bounds clip applied only when regions exist
- confidence: sure

## A single-line range leaves snapping on an entirely invisible axis
- where: packages/guides/src/grid/lattice.ts:50 (lattice)
- scenario: Pass { x: { pitch: 20, from: 40, to: 40 }, y: 20 } to createGridPreset. The horizontal family receives a zero-width extent from the vertical rule and vanishes at every zoom, while the paired snap source still moves subjects onto its invisible horizontal lines. The preset should agree with its layer about whether that family exists.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/lattice.ts, packages/guides/src/sources/grid.ts
- size: design
- cause: an axis's position limits also terminate the perpendicular family
- confidence: sure

## Scope chains accept an empty array and then dereference its missing root
- where: packages/guides/src/grid/reading.ts:48 (linesInChain)
- scenario: A consumer supplies GridScopes.root and passes an initially empty array of nested scopes as the optional chain to gridLines, or stores it on a GridRegion. The declared readonly UnitScope[] accepts that array, but reading even spacing 20 throws while accessing system on undefined. The contract should require a rooted nonempty chain or treat the empty chain as the root alone.
- evidence: read
- severity: low
- fix: packages/guides/src/grid/reading.ts, packages/guides/src/grid/regions.ts
- size: design
- cause: array type permits a missing root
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

<!-- done: 10 findings, files read: 13 -->
