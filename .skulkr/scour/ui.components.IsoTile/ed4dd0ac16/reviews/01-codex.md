# ui.components.IsoTile — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of tile geometry, stack and shelf layout, and interaction.

## Findings

### [Low] Ending a hover clears tracing while a tile still has keyboard focus

`packages/ui/src/components/IsoTile/TileShelf.tsx:60` and `packages/ui/src/components/IsoTile/TileStacks.tsx:69` update one trace key for both focus and hover. After a keyboard user focuses a tile, moving the pointer across a tile and then out clears that key even though the focus never left. The focused tile and its matches in linked charts lose their trace until another focus or hover event.

### [Low] Holding Space repeatedly activates a tile

`packages/ui/src/components/IsoTile/IsoTile.tsx:55` calls the pick handler on every Space keydown, including keyboard auto-repeat. One sustained press can repeatedly invoke the chart's pick callback, so a consumer that toggles selection may end with an unexpected selection state.
