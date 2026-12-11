# Findings: guides.grid

## Overlapping sibling regions both draw their lattices in the overlap, while hit-testing gives it to the later one only
- where: packages/guides/src/grid/layer.ts:103 (createGridLayer draw, `visit`)
- scenario: two sibling containers that each run their own grid (say pitches 10 and 7) overlap. `visit` draws each sibling's lattice clipped to its own outline, cutting out only its own child regions (`withHoles(r.outline, r.regions ?? [], lines)`). Nothing cuts the later sibling out of the earlier one, so in the overlap both lattices draw on top of each other (the default strokes are translucent, so both show). `regionAt` (regions.ts:110) gives the overlap to the later sibling alone, so `pointToGridCell` and the highlight follow a lattice that is drawn mixed in with another one. Last week's D1 fix took the root's lattice out of the overlap but left this sibling-to-sibling case.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/layer.ts
- size: function
- cause: later siblings not cut out of earlier siblings' clips
- confidence: likely

## A child region overhanging its parent's outline draws over the root lattice, and hit-testing in the overhang skips it
- where: packages/guides/src/grid/layer.ts:102 (createGridLayer draw), packages/guides/src/grid/regions.ts:110 (regionAt)
- scenario: a child box inside a grid-owning container, partly dragged out past the container's edge (containers don't clip their children). The root lattice is clipped with holes for top-level regions only (`withHoles(rectOutline(b), regions, root)`), so the root lattice still draws in the child's overhang. The child's lattice also draws there, since it is clipped only to its own outline. `regionAt` descends into `r.regions` only when the point is inside the parent's outline, so a point in the overhang resolves to the root (or to a sibling), not to the child whose lattice is drawn there. Drawing and hit-testing disagree, and two lattices overlay each other.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/layer.ts, packages/guides/src/grid/regions.ts
- size: function
- cause: holes and hit test only look at direct children inside their parent's outline
- confidence: likely

## A region cell's highlight box runs past the region's outline into the lattice around it
- where: packages/guides/src/grid/pointToGridCell.ts:63 (cellIn)
- scenario: a container 105 wide with pitch 10. Hovering its last column gives cell box x 100..110, but the region (and its drawn lattice) ends at 105. `cellIn` clamps to `within` only on an axis with no lines, so `createCellHighlightLayer` fills 5 units past the container, over the parent's lattice. Should be clipped to the region's outline box (or to the outline itself).
- evidence: read
- severity: low
- fix: packages/guides/src/grid/pointToGridCell.ts
- size: line
- cause: cell box not intersected with region bounds
- confidence: likely

## The dev-mode invalid-axis warning set grows without bound
- where: packages/guides/src/grid/axes.ts:56 (warnInvalid)
- scenario: `warnedInvalid` is keyed by the full message, which includes the bad number. A pitch bound to a control that passes through negative values (a slider, a computed pitch) gives a new key for each value, and none is ever dropped, so the module-level Set grows for the life of the page. This only happens in development builds.
- evidence: read
- severity: low
- size: line
- cause: unbounded memo keyed by value
- confidence: sure

## Files read
packages/guides/src/grid/axes.ts
packages/guides/src/grid/cellHighlight.ts
packages/guides/src/grid/fit.ts
packages/guides/src/grid/index.ts
packages/guides/src/grid/lattice.ts
packages/guides/src/grid/layer.ts
packages/guides/src/grid/pointToGridCell.ts
packages/guides/src/grid/preset.ts
packages/guides/src/grid/reading.ts
packages/guides/src/grid/regions.ts
packages/guides/src/grid/roundToCell.ts
packages/guides/src/grid/useGridCellHover.ts

<!-- done: 4 findings, files read: 12 -->
