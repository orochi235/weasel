## createGridPreset draws a bounds-anchored lattice but snaps to one through (0, 0)
- where: packages/guides/src/grid/preset.ts:22 (createGridPreset)
- scenario: `createGridPreset({ spacing: 10, bounds: () => ({ x: 3, y: 3, width: 800, height: 600 }) })`. The layer anchors its root lines, and its frameless regions' lines, at the bounds' corner (`layer.ts:98`, `anchor`), so lines draw at x = 3, 13, 23… `snap` defaults to `{}`, so `gridSnapSource` gets no `origin` and uses `(0, 0)` (`sources/grid.ts:76`). Gestures snap to 0, 10, 20…, off every drawn line. `layer.ts:97` says the anchor is "as snapping reads them", but the preset never passes it. The preset's own doc says what is drawn is what snaps.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/preset.ts, packages/guides/src/grid/layer.ts
- size: function
- cause: two origins for one lattice; the preset doesn't carry the bounds anchor into the snap source
- confidence: sure

## The dev warning dedupe set grows without a bound
- where: packages/guides/src/grid/axes.ts:57 (warnInvalid)
- scenario: in development, a pitch or offset bound to a slider or text field passes through many invalid values (-1, -1.5, NaN, …). Each distinct message, which embeds the number, adds an entry to the module-level `warnedInvalid` Set. Nothing ever removes one, so it grows for the life of the page.
- evidence: read
- severity: low
- size: line
- cause: dedupe key includes the value; no cap
- confidence: sure

## A cell highlighted in a region spills past the region's outline
- where: packages/guides/src/grid/pointToGridCell.ts:60 (pointToGridCell / cellIn)
- scenario: take a frameless region whose outline does not fall on its own lines, e.g. a container spanning x 5..37 with pitch 10. Hovering at x = 36 gives the cell 30..40. `createCellHighlightLayer` fills that box unclipped (`cellHighlight.ts:33`), so the fill reaches 3 units over the parent's lattice. The grid layer clips the region's lattice to its outline (`layer.ts:107`). The box is clipped to the region only on an axis with no lines (`within && !lines.x`).
- evidence: read
- severity: low
- fix: packages/guides/src/grid/pointToGridCell.ts, packages/guides/src/grid/cellHighlight.ts
- size: function
- cause: cell box not intersected with the region's outline on axes with lines
- confidence: likely

## Overlapping sibling regions bring the root lattice back where they overlap
- where: packages/guides/src/grid/layer.ts:103 (createGridLayer → withHoles)
- scenario: two sibling grid containers overlap. The root's clip is `rectOutline(b)` with both outlines as holes under `evenodd`. In the overlap, the point is inside three contours, an odd count, so the root lattice draws there on top of both regions' own lattices. `regionAt` gives that point to the first region, so hover and snapping disagree with what is drawn.
- evidence: read
- severity: low
- size: function
- cause: even-odd parity used for hole union
- confidence: likely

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
