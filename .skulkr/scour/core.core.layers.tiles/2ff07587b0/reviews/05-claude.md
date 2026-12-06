## A part-baked tile nobody asks for again keeps the canvas drawing frames forever and holds its own scratch buffer
- where: packages/core/src/core/layers/tileHost.ts:139 (layerFrame), packages/core/src/core/layers/tileSplit.ts:85 (createTileBakes.bake)
- scenario: a tile at level z is part-baked (its bake ran past the frame budget, so `part` is set and `inFlight` is true). The user then zooms past `maxLevel` (`TilePyramid.run` returns `live: true` at pyramid.ts:107 without calling `bake`), or pans back over tiles already held so the pyramid's bake order is empty. `part` is only ever cleared by `bake` being called for another key, `damaged`, or `dispose`, so it stays set: every frame `l.bakes.inFlight` sets `owes = true`, `owesFrame()` answers true, and the canvas renders continuously while nothing is baking. The bake's own multisampled scratch target (`TileTextures.ownScratch`, ~514² texels with stencil, times the sample count) also stays allocated until the layer is dropped. Expected: a part bake whose tile is no longer wanted is canceled, or at least does not owe frames.
- evidence: read (pyramid.ts:105-108 returns before any `bake` call; tileSplit.ts `part` lifecycle; tileHost.ts:139 `|| l.bakes.inFlight`)
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts, packages/core/src/core/layers/tileSplit.ts
- size: function
- cause: in-flight part never retired when unrequested
- confidence: likely

## `baked` and the shared tile budget count a part bake that finished nothing as a baked tile
- where: packages/core/src/core/layers/tileHost.ts:136 (layerFrame)
- scenario: `TilePyramid.run` increments `baked` for every `bake` call, including one that returns null because the tile is only part-done (pyramid.ts:143-147). The host adds `frame.baked` to `stats.baked`, documented as "Tiles baked this frame", so a slow layer reports a tile baked every frame of a multi-frame part bake while none arrives. The same count feeds `spent` and `share.tiles - stats.baked`, so a later tiled layer on the canvas gets its tile allowance cut by bakes that produced nothing, and `endFrame` skips `baker.idle()` for them.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/tileHost.ts, packages/tiles/src/pyramid.ts
- size: function
- cause: attempts counted as completions
- confidence: likely

## A layer whose `deps` go from undefined to defined never stales its tiles
- where: packages/core/src/core/layers/tileHost.ts:110 (layerFrame)
- scenario: `depsMoved` requires `l.deps !== undefined`. A layer that passes `deps` as undefined on one frame (e.g. while data loads) and then an array on the next is treated as unchanged, so tiles baked under the old content keep showing until something else dirties them. Expected: undefined → defined (after a first frame) counts as a change, as undefined is "deps not tracked" only for the first frame of a pyramid.
- evidence: read
- severity: low
- size: line
- cause: undefined conflated with "first frame"
- confidence: likely

## Files read
packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 3 findings, files read: 5 -->
