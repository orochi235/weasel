## The draw-through cap counts stale tiles, not the screen they cover, so a stale stand-in tile draws the layer live over most of the screen
- where: packages/core/src/core/layers/tileHost.ts:142 (layerFrame)
- scenario: `frame.stale` (pyramid `drawsFor`, packages/tiles/src/pyramid.ts:281) lists every stale tile drawn, including coarser ancestors and floor tiles standing in for missing spots. A layer zoomed in to a level whose tiles are not baked yet shows a floor or ancestor tile as a stand-in. An edit dirties that coarse tile this frame, so `editing` holds 1 key, and `1 <= max(1, onScreen * 0.25)` passes. Its quads are skipped and the layer is drawn live, clipped to that coarse tile's bounds, which can cover the whole screen. The doc says a draw-through may cover "at most this share of the screen's tiles". In practice the whole layer draws live every frame while the edit goes on (and `owes` keeps frames coming), which is the cost tiling exists to avoid.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: function
- cause: cap measured in tile count across mixed levels, not screen area
- confidence: likely

## A deps change is missed when one frame passes `deps` undefined between two defined lists
- where: packages/core/src/core/layers/tileHost.ts:110 (layerFrame)
- scenario: frame 1 passes deps `[a]`, frame 2 passes `undefined` (so `l.deps = undefined`), frame 3 passes `[b]`. `depsMoved` needs `l.deps !== undefined`, so frame 3 does not stale any tiles, and tiles baked from the old content keep showing. Expected: a list that differs from the last defined list stales every tile. The fix is to keep the last defined list, or to treat undefined→defined as moved.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/tileHost.ts
- size: line
- cause: last deps overwritten with undefined
- confidence: sure

## `TileHostStats.baked` counts bake attempts, not tiles baked
- where: packages/core/src/core/layers/tileHost.ts:127 (layerFrame)
- scenario: `pyramid.run` increments `baked` for every call to `bake`, including part-bakes that return null (packages/tiles/src/pyramid.ts:143-147). A frame that only advances a tile baked in parts reports `baked: 1`, and so does each frame after it until the tile finishes. The field's doc says "Tiles baked this frame", so the stats over-report bakes and say nothing about tiles still in parts. The same count also decides `baker.idle()` in `endFrame`.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/tileHost.ts
- size: line
- cause: pyramid's attempt count read as completions
- confidence: sure

## Files read
packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 3 findings, files read: 5 -->
