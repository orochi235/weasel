## A tagged grid spacing whose unit a container's scope lacks throws out of every grid read inside that container
- where: packages/guides/src/grid/reading.ts:43 (gridLines), via containerLines/scopeSpacing at reading.ts:50
- scenario: `scopes = { root: { system: IMPERIAL_INCHES } }`, `spacing = { value: 1, unit: 'in' }`, no `scopes.spacing`, and a container declaring `units: { system: METRIC_MM, scale: 1/25.4 }` (the inch-scene-with-mm-assembly case `scope.test.ts` models). `containerLines` falls back to the root `spacing` "read there", so `resolveScoped({ value: 1, unit: 'in' }, chain)` reads `'in'` in `METRIC_MM` (units mm, cm, m, km) and `scaleOrThrow` throws. `createGridLayer`'s `draw` rethrows ("x axis: …"), so the whole layer, root lattice included, fails on every paint; `pointToGridCell` (and `useGridCellHover`'s refresh on every pointermove and `getCell`) and `gridSnapSource` throw the same way. It should read a tag the innermost system does not name in the scope that does (the root's, where the spacing was written), or otherwise give the container a lattice rather than throwing.
- evidence: read (resolveUnit → scaleOrThrow in packages/quantity/src/units.ts:79; METRIC_MM at units.ts:175)
- severity: medium
- fix: packages/guides/src/grid/reading.ts
- size: function
- cause: default container spacing read in a system it was not written in
- confidence: sure

## Overlapping or overhanging regions flip the even-odd clips, so a lattice draws where another owns the ground, and hit-testing picks a different region than paint stacks on top
- where: packages/guides/src/grid/layer.ts:96 (createGridLayer draw / withHoles), packages/guides/src/grid/regions.ts:108 (regionAt)
- scenario: two sibling containers running their own grids overlap. The root clip is `rectOutline(b)` plus both outlines as holes under `evenodd`, so the overlap is covered twice, counts as inside, and the root lattice draws there on top of both sibling lattices (each of which also draws there). `regionAt` returns the first sibling in scene order for a point in the overlap, while `visit` pushes the later sibling's lattice last, so it paints on top: the highlighted/snapped cell is on the lattice underneath. The same parity flip happens when a child region's outline extends past its parent's: the part outside the parent becomes clip-inside for the parent, and on a turned parent, whose `regionLattice` box is the outline's bounding box, the parent's lines draw in that overhang. Holes should be unioned (or clipped by nonzero with reversed winding) and hit order should match paint order.
- evidence: read
- severity: low
- fix: packages/guides/src/grid/layer.ts, packages/guides/src/grid/regions.ts
- size: function
- cause: holes combined by parity, not union; hit order ≠ paint order
- confidence: likely

## The development warning's dedupe set grows without bound
- where: packages/guides/src/grid/axes.ts:57 (warnInvalid)
- scenario: in development, a pitch, offset or range bound driven from a control (a slider dragged through negative values, a `from` dragged past `to`) produces a distinct message for each value, since the key embeds the number (`pitch -3.25 is not …`). Each is added to the module-level `warnedInvalid` and never removed, so the set and the console grow with every invalid value seen in the session. Key it by the kind of problem (and axis), not the value, or cap it.
- evidence: read
- severity: low
- size: line
- cause: dedupe key includes the value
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

<!-- done: 3 findings, files read: 12 -->
