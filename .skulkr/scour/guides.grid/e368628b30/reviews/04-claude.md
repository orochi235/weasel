## Overlapping sibling regions (or a child region poking out of its parent) draw the root's lattice, and every region's, in the overlap, and hover picks a different one
- where: packages/guides/src/grid/layer.ts:107 (createGridLayer draw / withHoles)
- scenario: two top-level containers running their own grids overlap (two frames dragged over each other). The root clip is `rectOutline(b)` plus one hole contour per region under `evenodd`, so the overlap is covered three times, which is odd, and counts as inside: the root lattice draws there. Region A's lattice (clipped to A) and region B's (clipped to B) also both draw there, so the overlap shows three lattices on top of each other. `regionAt` (regions.ts:110) meanwhile answers the first sibling in `scene.nodes` order, so `pointToGridCell` / `useGridCellHover` highlight a cell on A's lattice while B paints over it. A child region that sticks out of its parent's outline gets the same thing: the parent's clip (`withHoles(r.outline, r.regions)`) turns the part of the child outside the parent into an inside area, so the parent's lattice draws outside the parent, the root's draws there too (only top-level regions are holes in it), and `regionAt` answers root there because it only descends into a parent that contains the point. What should happen: each point gets exactly one lattice, the same one `regionAt` reports (for example, holes unioned with nonzero winding, or later siblings clipped out of earlier ones, matching hit order).
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/layer.ts, packages/guides/src/grid/regions.ts
- size: design
- cause: evenodd parity clip assumes disjoint holes nested inside their parent
- confidence: likely

## A grid preset with `bounds` draws lines from the bounds' corner but snaps from (0, 0)
- where: packages/guides/src/grid/preset.ts:22 (createGridPreset)
- scenario: `createGridPreset({ spacing: 10, bounds: () => page })` with the page at (5, 5). `createGridLayer` anchors the root lattice (and every frameless region's lattice) at `bounds.x/y` (layer.ts:103), so the lines it draws sit at 5, 15, 25…. The preset's snap source gets `origin` only from `snap.origin`, which defaults to (0, 0), so gestures snap to 0, 10, 20…, between the drawn lines. The layer's own comment says it anchors at the bounds' corner "as snapping reads them", but nothing in the preset connects the two, and `pointToGridCell` / `useGridCellHover` take a separate `origin` too. What should happen: the preset gives one anchor to both, or the layer anchors at an `origin` option in the same way snapping does rather than deriving it from `bounds`.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/layer.ts
- size: function
- cause: the drawn anchor and the snap origin are answered in two places
- confidence: sure

## The invalid-axis warning set grows without bound
- where: packages/guides/src/grid/axes.ts:56 (warnInvalid)
- scenario: in development, a grid whose `from`/`to` or pitch is driven by a slider or an animation that passes through invalid values (`from` past `to`, a negative pitch) warns once per distinct message. Each message embeds the numbers, so every new value adds a string to `warnedInvalid`, which is never pruned, and each new value also logs a new console warning. What should happen: dedupe on the kind of problem (or cap the set) so the set and the console stay bounded.
- evidence: read
- severity: low
- size: line
- cause: dedupe key includes the free-form values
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
