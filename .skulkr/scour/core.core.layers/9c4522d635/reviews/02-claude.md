## A part-baked tile is canceled by the next tile the same frame asks for, so a tile that needs parts can restart forever
- where: packages/core/src/core/layers/tileSplit.ts:100 (createTileBakes → bake)
- scenario: `TileBakes` holds one part-baked tile. `TilePyramid.run` (packages/tiles/src/pyramid.ts:127-135) keeps calling `bake` for further keys after one returns null, while fewer than `budget.tiles` were tried and time is left. A's part loop stops at `did > 0 && est > left` (next part estimated past the time left, but time remains), returns null; run then asks for B, and `if (part && part.id !== id) cancel()` throws A's finished parts away. Next frame the same order asks A first, rebakes the same leading parts, stops the same way, and B cancels it again. A dense layer whose tiles each need several parts, with two or more tiles wanted, never finishes a tile (or finishes far slower than the budget allows); the host keeps `owes` set and the canvas repaints every frame. Should keep A's progress (one in-flight bake per key, or decline B while A is in flight).
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileSplit.ts, possibly packages/tiles/src/pyramid.ts
- size: function
- cause: single in-flight part slot canceled by any other key
- confidence: likely

## Each tiled layer gets the whole byte budget, so the canvas-wide bound multiplies by the number of tiled layers
- where: packages/core/src/core/layers/tileHost.ts:103 (createTileHost → pyramidFor)
- scenario: `TileBudgetOptions.bytes` is documented as "Bytes every tiled layer of the canvas may hold" (tiles.ts:42), but every pyramid is built with `maxBytes: share.bytes`. Three tiled layers may hold 3 × 256 MiB of GPU textures by default. Should share one bound across layers (divide it, or one cache).
- evidence: read
- severity: medium
- size: function
- cause: per-pyramid bound fed the canvas-wide budget
- confidence: sure

## Changes to a tiled layer's `maxLevel`, `fadeMs`, `floorTiles` or `bounds` after its first frame are ignored
- where: packages/core/src/core/layers/tileHost.ts:94 (createTileHost → pyramidFor)
- scenario: the `TilePyramid` is built once per layer id from the first frame's `TileOptions`; only a `tilePx` change rebuilds it. A consumer that raises `maxLevel` (or passes a new `bounds` thunk closing over new props, or a new `fadeMs`) keeps the old value until the layer is unmounted; `floor` calls the first frame's `opts.bounds` closure forever, so a bounds thunk capturing render-time state reports stale content extents.
- evidence: read
- severity: low
- size: function
- cause: options captured at pyramid creation
- confidence: sure

## A `draw` that throws in the middle of a part-baked tile drops that part, and the tile later finishes with a hole
- where: packages/core/src/core/layers/tileSplit.ts:113 (createTileBakes → bake)
- scenario: `const box = p.todo.pop()!` runs before `timed(... p.bake.draw(drawn(key, draw, box)))`. If the layer's `draw` throws there, the exception leaves `bake` (caught by `drawTiledLayer`, reported), but `part` stays set with `box` already removed from `todo`. Next frame the same tile continues from the remaining boxes, `finish()`es, and the pyramid caches a tile with that square never drawn; it stays empty until something stales it. Should cancel the part (or push the box back) on throw.
- evidence: read
- severity: low
- size: line
- cause: work item popped before a throwing call, no cleanup
- confidence: sure

## `gateLayer` over a tiled layer keeps painting while hidden
- where: packages/core/src/core/layers/gateLayer.ts:22 (gateLayer)
- scenario: the wrapper spreads `...layer`, so `tiles` flows through, but gating happens only in `draw`. `drawTiledLayer` paints from the tile pyramid and calls `draw` only to bake. With no `deps` on the wrapped layer, `visible()` going false never stales anything: the held tiles keep drawing while the gate says hidden. With `deps`, the stale tiles still draw (and drive the draw-through path) until rebaked empty. The gate should short-circuit before the tile path, e.g. drop to `[]` in drawLayers or not forward `tiles` blindly.
- evidence: read
- severity: low
- size: function
- cause: gate applied to draw only, tiles bypass draw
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
