## A part-baked tile that stops being asked for stays in flight forever, so the canvas never stops drawing frames
- where: packages/core/src/core/layers/tileHost.ts:119 (layerFrame), packages/core/src/core/layers/tileSplit.ts:113 (createTileBakes.bake)
- scenario: a tiled layer starts baking a costly tile in parts (`part` set, `inFlight` true). The next frame the view pans into a region whose tiles are all held, or zooms past `maxLevel` (where `pyramid.run` returns `live` without calling `bake`). Nothing asks for any tile, so `bake` never runs and `part` is never canceled: only another tile's `bake` call, `damaged`, or `dispose` clears it. `layerFrame` then sets `owes = true` on every frame from `l.bakes.inFlight` (this check runs before the `frame.live` return too). `owesFrame()` stays true, the canvas redraws every frame while idle, and the part bake keeps its own scratch texture (`ownScratch(size)`) until the user pans back or edits. Expected: a part whose tile was not asked for this frame is dropped, or at least not counted as owing a frame.
- evidence: read (`TilePyramid.run` returns early on live, and `bakeOrder` only lists tiles that are missing or stale)
- severity: medium
- fix: packages/core/src/core/layers/tileSplit.ts, packages/core/src/core/layers/tileHost.ts
- size: function
- cause: in-flight part outlives demand for its tile
- confidence: likely

## A part bake is thrown away whenever another tile ranks first in a later frame, so during a steady pan a costly tile may never finish
- where: packages/core/src/core/layers/tileSplit.ts:98 (createTileBakes.bake)
- scenario: tile A is costly, so it is baked in parts across frames. On the next frame the pyramid's order (floor, then tiles missing on screen) asks for B first, which happens whenever a pan uncovers a new missing tile ahead of A. `part.frame !== frame`, so `yields` is false and `cancel()` drops all of A's progress. On a dense layer during a slow continuous pan, every frame restarts a new part bake, and costly tiles finish only once motion stops. Coarse stand-ins show in the meantime, and the time spent on the dropped parts is wasted. Expected: a part bake that is still wanted keeps its progress, and the new tile bakes whole or waits.
- evidence: read
- severity: low
- size: function
- cause: cancel keyed on request order, not on whether the tile is still wanted
- confidence: likely

## `TileHostStats.baked` counts bake requests, including part bakes that returned nothing, not tiles baked
- where: packages/core/src/core/layers/tileHost.ts:115 (layerFrame)
- scenario: `stats.baked += frame.baked`, and `TilePyramid.run` increments `baked` for every `bake(key)` call, including calls that returned null (a part bake still in progress, or a lost context). A frame that only advanced one part bake reports `baked: 1`, which contradicts its doc comment ("Tiles baked this frame"). Any perf readout or test using the stat overcounts. The same count also drives the `spent` and `tiles` budget split between layers, which is arguably right for the budget but not for the stat.
- evidence: read (packages/tiles/src/pyramid.ts:141-149)
- severity: low
- size: line
- cause: stat reads request count
- confidence: sure

## A deps change is missed when a layer's deps were undefined on the frame before
- where: packages/core/src/core/layers/tileHost.ts:103 (layerFrame)
- scenario: `depsMoved` requires `l.deps !== undefined`. Suppose a layer passes deps `[a]` in frame 1, `undefined` in frame 2 (for example, while a prop is momentarily unset), and `[b]` in frame 3. Frame 3 compares against `undefined` and does not stale the tiles, so content baked under `a` keeps showing. Only a freshly created layer should skip the comparison.
- evidence: read
- severity: low
- size: line
- cause: undefined deps used as the "first frame" sentinel
- confidence: sure

## Files read
packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 4 findings, files read: 5 -->
