# Findings: core.core.layers

## A part-baked tile is canceled by the next tile's bake in the same frame, so a costly tile can restart every frame and never finish
- where: packages/core/src/core/layers/tileSplit.ts:101 (createTileBakes → bake)
- scenario: a dense tiled layer where a whole tile costs more than the frame's budget. `bake(keyA)` starts a part bake. It returns null once `did > 0 && est > left`, or once `clock() >= deadline`. `TilePyramid.run` (packages/tiles/src/pyramid.ts:127-135) counts the null as one baked tile and moves on to the next key while `baked < budget.tiles` (default 4) and `clock() - start < budget.ms`. The run's `start` is read after the host's `t0`, so the run usually still has a sliver of time left when the bake hits its deadline. The next call, `bake(keyB)`, takes `part.id !== id` → `cancel()`, which throws away keyA's finished parts. The next frame orders keyA first again and starts over from nothing. A tile whose bake spans more than one frame then never completes; the screen keeps showing stand-ins and `owesFrame()` stays true. What should happen: a tile that is part-baked keeps its parts until it finishes. Either the host stops the run after an unfinished part, or the bakes hold more than one part in flight.
- evidence: read
- severity: high
- fix: packages/core/src/core/layers/tileSplit.ts, packages/core/src/core/layers/tileHost.ts
- size: function
- cause: single in-flight part canceled by any other key
- confidence: likely

## The tile byte bound applies to each tiled layer, not to the canvas as documented
- where: packages/core/src/core/layers/tileHost.ts:100 (createTileHost → pyramidFor)
- scenario: `TileBudgetOptions.bytes` is documented as "Bytes every tiled layer of the canvas may hold. Default 256 MiB". Each layer's `TilePyramid` is built with `maxBytes: share.bytes`, and each pyramid's `TileCache` trims only against its own total (packages/tiles/src/cache.ts:136). A canvas with three tiled layers can therefore hold 768 MiB of GPU textures. Only the frame's time and tile counts are shared across layers; the bytes are not. What should happen: the layers share one byte bound, or the bound is split among them.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: design
- cause: per-pyramid maxBytes given the canvas-wide budget
- confidence: sure

## A tiled layer's `maxLevel`, `fadeMs`, `floorTiles` and `bounds` are frozen at the first frame
- where: packages/core/src/core/layers/tileHost.ts:91-108 (createTileHost → pyramidFor)
- scenario: the pyramid is rebuilt only when `tilePx` changes. A consumer that renders `tiles: { maxLevel: n, bounds: () => contentBox }` with new values keeps the first frame's values: `maxLevel` and `fadeMs` go into the `TilePyramid` constructor, and the `floor` closure keeps calling the first `opts.bounds` and `opts.floorTiles`. A `bounds` thunk that closes over props, such as the extent of a document that has since grown, keeps answering the old box, so the floor no longer covers the new content and no coarse tile stands in for it. A changed `maxLevel` is silently ignored. (`damage` is read fresh each frame, so it is not affected.) What should happen: the floor reads the current opts, and a change of `maxLevel`/`fadeMs` either rebuilds the pyramid or reaches it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: function
- cause: pyramid keyed on tilePx only; closure over first opts
- confidence: sure

## Every tiled layer bakes at least one tile per frame, even after the shared tile budget is spent
- where: packages/core/src/core/layers/tileHost.ts:131 (layerFrame)
- scenario: `tiles: Math.max(1, share.tiles - stats.baked)`, and `TilePyramid.run` always bakes its first key (`baked > 0 &&` guard). With 6 tiled layers and the default `tiles: 4`, one frame bakes 6 tiles. Each bake also gets the 2 ms `FLOOR_MS` floor even after `ms` reaches 0. So "Tiles a frame may bake at most, which caps the GPU work" does not cap anything once there are more layers than the cap.
- evidence: read
- severity: low
- size: line
- cause: per-layer floor of one tile
- confidence: sure

## A damage box that touches only a tile's gutter does not cancel that tile's part bake
- where: packages/core/src/core/layers/tileSplit.ts:134 (createTileBakes → damaged)
- scenario: the overlap test uses `scheme.boundsOf(part.key)`. The bake itself draws `GUTTER` texels past each edge (`drawn`, tileView offset by `GUTTER / k`). Damage lying just outside the tile but inside its gutter leaves the parts already baked in place, and they hold stale gutter texels. Bilinear sampling at the seam then reads the stale content. Whether this shows depends on whether the pyramid re-dirties neighbors; low.
- evidence: read
- severity: low
- size: line
- cause: overlap test ignores gutter
- confidence: likely

## Files read
packages/core/src/core/layers/backgroundFill.ts
packages/core/src/core/layers/children.ts
packages/core/src/core/layers/dims.ts
packages/core/src/core/layers/gateLayer.ts
packages/core/src/core/layers/layerGroup.ts
packages/core/src/core/layers/layerVisibility.ts
packages/core/src/core/layers/redrawSource.ts
packages/core/src/core/layers/render.ts
packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 5 findings, files read: 13 -->
