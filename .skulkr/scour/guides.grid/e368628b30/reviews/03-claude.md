## Overlapping sibling regions draw both lattices and the root's in the overlap, while hit-testing picks one
- where: packages/guides/src/grid/layer.ts:111 (createGridLayer draw / withHoles), packages/guides/src/grid/regions.ts:108 (regionAt)
- scenario: two top-level containers with their own grid (e.g. two frames declaring `units`, or `gridOf` giving each a spacing) overlap. The root clip is `rectOutline(b)` plus both outlines as `evenodd` holes, so in the overlap the parity is 3 (odd) and the root lattice draws there again; each region's own clip also includes the overlap, so both region lattices draw there too — three lattices stacked. `regionAt` returns the first sibling in `scene.nodes` order, so `pointToGridCell`/`useGridCellHover` highlight a cell on only one of them, and the later-drawn (on top) lattice is not the one hit. Expected: the overlap shows one lattice — the one hit-testing and snapping use — and never the root's.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/layer.ts, packages/guides/src/grid/regions.ts
- size: function
- cause: holes cut by even-odd parity, not union; no shared rule for which sibling owns an overlap
- confidence: likely

## A nested region lying partly outside its parent's outline draws over the root lattice but hit-tests as root
- where: packages/guides/src/grid/layer.ts:114 (visit), packages/guides/src/grid/regions.ts:108 (regionAt)
- scenario: a container with its own grid sits inside a parent container that also has one, but is positioned partly outside the parent's box (children are not clipped to their parent). Only top-level regions are holes in the root's clip, so the root lattice draws under the outside part, and `visit(inner)` draws the child's lattice there as well (its clip is its own outline). `regionAt` only recurses into a region whose outline holds the point, so a point in the outside part returns `null` → `pointToGridCell` gives the root cell. Drawn: root + child lattice; hit/snap: root. Also, the parent's clip `withHoles(r.outline, r.regions)` uses evenodd, so the part of the child hole outside the parent's outline flips to inside — harmless only while the parent's lines stay within its outline (not so for a non-box `outlineOf` outline whose bbox exceeds it).
- evidence: read
- severity: low
- fix: packages/guides/src/grid/layer.ts, packages/guides/src/grid/regions.ts
- size: function
- cause: holes and hit-test assume nested outlines are contained in their parent's
- confidence: likely

## The invalid-axis warning dedupe set grows without bound
- where: packages/guides/src/grid/axes.ts:57 (warnedInvalid / warnInvalid)
- scenario: in development, a pitch bound to a slider or a computed value that goes negative or NaN repeatedly (e.g. `pitch = width / n` while dragging past zero) produces a distinct message per value (`pitch -3.217… is not a positive finite number`), each added to the module-level `warnedInvalid` Set forever. Expected: a bounded cache (cap the count, or key on the kind of problem rather than the value).
- evidence: read
- severity: low
- size: line
- cause: dedupe keyed on value-bearing message, no cap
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
