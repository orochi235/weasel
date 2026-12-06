## The draw-through share counts a stale stand-in from any level as one screen tile, so a stale coarse or floor tile can send the whole screen live
- where: packages/core/src/core/layers/tileHost.ts:136 (createTileHost layerFrame, `editing` / `through`)
- scenario: `frame.stale` comes from `TilePyramid.drawsFor` (packages/tiles/src/pyramid.ts:281-306), which marks every tile drawn, including coarser ancestors standing in for missing tiles and finer children. Zoom in so the level's own tiles are not baked yet and a floor tile (or any coarse ancestor) stands in across the screen, then edit: that ancestor is dirtied, so `editing = [ancestorKey]`, `editing.length` is 1 ≤ `max(1, onScreen * 0.25)`, `through` is true, and the layer's whole draw runs live every frame of the edit, clipped to the ancestor's bounds, which cover the whole screen. `DRAW_THROUGH_SHARE` is meant to cap draw-through at a quarter of the screen's tiles; here it covers all of it. Several stale finer children count the other way: each counts as a full tile though it covers a quarter of one.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: function
- cause: share counted as a tile count, not as area at the frame's level
- confidence: likely

## A part-baked tile is thrown away whenever a later frame asks for another tile first, so a steady pan can keep an expensive layer from finishing any tile
- where: packages/core/src/core/layers/tileSplit.ts:100-102 (createTileBakes bake)
- scenario: a tile whose bake takes longer than one frame's budget is baked in parts (`part`). On the next frame, if the pyramid's bake order (floor, then missing on-screen tiles in scheme order, then stale ones; pyramid.ts:248-250) puts a different tile first, `part.frame !== frame`, so `yields` is false and `cancel()` drops the part-baked tile's progress. Panning up or left reveals a new missing tile ahead of the in-progress one in reading order on every frame. Each of those is part-baked in its turn, then canceled the next frame by the next new tile. On a layer dense enough to need more than one frame per tile, no tile completes until the pan stops, and coarse stand-ins remain on screen the whole time.
- evidence: read
- severity: medium
- size: design
- cause: in-flight part ranks below whatever the next frame asks first
- confidence: likely

## A layer whose `deps` pass through `undefined` never stales its tiles when they come back changed
- where: packages/core/src/core/layers/tileHost.ts:104-105 (createTileHost layerFrame, `depsMoved`)
- scenario: `depsMoved` requires both `deps` and `l.deps` to be defined, and `l.deps = deps` runs every frame. Take a layer drawn with deps `[a]`, then for a frame with `deps: undefined`, then with `[b]`. On the `[b]` frame `l.deps` is `undefined`, so the comparison is skipped and the tiles baked from `a` stay fresh and keep being drawn. Remembering the last defined deps rather than the last value would catch it.
- evidence: read
- severity: low
- size: line
- cause: last-seen deps overwritten with undefined
- confidence: sure

## `TileHostStats.bakeMs` counts the whole pyramid frame, not the baking
- where: packages/core/src/core/layers/tileHost.ts:123 (createTileHost layerFrame)
- scenario: `stats.bakeMs += clock() - t0` wraps all of `pyramid.run`: level choice, the bake order, `drawsFor`, and trimming. A frame that bakes nothing still adds its planning time, so a caller reading `bakeMs` as documented ("Milliseconds spent baking them") with `baked: 0` sees a nonzero bake cost.
- evidence: read
- severity: low
- size: line
- cause: timer brackets run(), not the bake callback
- confidence: sure

## Files read
packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 4 findings, files read: 5 -->
