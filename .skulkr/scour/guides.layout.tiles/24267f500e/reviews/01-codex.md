# guides.layout_2 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered slot and point strategies, tile cell geometry, growth and scrolling, and multi-item tile placement.

## Mixed tile drops can lose valid swap targets in a grid that allows overflow

Medium severity. Confirmed by source inspection in `packages/guides/src/layout/strategies/tileDrop.ts` at `tileDropOf`, `tileOffers`, and `displacedBy`. In a full grid, a drop with one resident and one incoming child counts the resident's vacated cell as sufficient room for the incoming child, so no overflow cell is offered. If the resident is dropped on an occupied cell, the incoming child takes the vacated cell, and displacement finds no place for the other resident. The intended swap target is filtered out, even though the overflow policy could accommodate the incoming child on a new line. Account for the room needed by displacement when computing overflow offers for mixed drops.
