# guides.grid — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered grid-axis rules, lattice rendering and clipping, unit scoping, cell hit testing, and hover highlights.

## A highlighted edge cell can spill outside its grid region

Low severity. Confirmed by source inspection in `packages/guides/src/grid/pointToGridCell.ts` at `cellIn` and `packages/guides/src/grid/cellHighlight.ts` at `createCellHighlightLayer`. The cell lookup uses the region bounds only for an axis with no grid lines. On an axis with lines, an edge cell keeps the complete interval between lines even when the region ends partway through it. The highlight draws that full rectangle without the outline clip used by the grid layer. Hovering within the region can therefore shade adjacent canvas where that grid does not draw. Carry the region outline through to the highlight and clip the fill to it.
