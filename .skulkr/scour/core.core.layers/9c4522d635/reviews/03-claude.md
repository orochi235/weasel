# Findings: core.core.layers

## The tile byte budget is per layer, not per canvas: N tiled layers may hold N × `bytes`
- where: packages/core/src/core/layers/tileHost.ts:103 (createTileHost / pyramidFor)
- scenario: a canvas with three tiled layers and the default `TileBudgetOptions.bytes` (256 MiB, documented as "Bytes every tiled layer of the canvas may hold"). Each layer's `TilePyramid` gets `maxBytes: share.bytes` on its own, and `TileCache` evicts against its own `total` only (packages/tiles/src/cache.ts:136), so the three layers together can hold 768 MiB of GPU textures. It should cap the sum across layers.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts (packages/tiles/src/cache.ts or pyramid.ts if the shared bound goes there)
- size: design
- cause: shared budget handed whole to each pyramid
- confidence: sure

## A tiled layer's `maxLevel`, `fadeMs`, `floorTiles` and `bounds` are fixed at the first frame; later values are silently ignored
- where: packages/core/src/core/layers/tileHost.ts:96 (pyramidFor)
- scenario: a layer's `tiles` options change between frames — `maxLevel` raised, or a new `bounds` closure over new content extents (a layer object rebuilt per render). `pyramidFor` rebuilds the pyramid only when `tilePx` changes; the `TilePyramid` keeps the first `opts.maxLevel`/`fadeMs` (pyramid.ts:96 reads `this.opts`) and the `floor` closure captures the first `opts`, so it calls the stale `bounds` thunk. The floor stays on the old extent (nothing stands in over new content) and the old `maxLevel` keeps deciding when to draw live. Only `tilePx` is honored.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts
- size: function
- cause: options captured at pyramid creation; only tilePx compared
- confidence: likely

## A layer `draw` that throws during a part bake drops that part's box, and the tile later finishes with a hole
- where: packages/core/src/core/layers/tileSplit.ts:115 (createTileBakes → bake)
- scenario: a tile is being baked in parts; on some frame the layer's `draw` throws (e.g. data briefly inconsistent). `const box = p.todo.pop()!` has already removed the box, then `drawn(key, draw, box)` throws out of `bake`, out of `pyramid.run`, and is caught by `drawTiledLayer`. `part` stays set with that box gone, so the next frame continues the same tile, never redraws the popped region, and `finish()` returns a tile with a blank square that is held as whole until something dirties it. It should cancel the part bake (or push the box back) when a part's draw throws.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileSplit.ts
- size: line
- cause: todo box popped before a throwing draw, no cleanup
- confidence: likely

## A screen-space layer with `tiles` reports an error on every frame with a tile host, and draws normally without one
- where: packages/core/src/core/layers/render.ts:282 (drawTiledLayer)
- scenario: a layer with `space: 'screen'` and `tiles` set. With a `TileHost`, `drawTiledLayer` throws and `onLayerError` → `console.error` runs every frame (60/s) while the layer paints nothing; with no host (`tiles` absent), the same layer draws live with no complaint. One setup mistake is answered two ways, and the error path is a per-frame flood rather than a once-only warning (`warnLayersOnce`, used for every other setup mistake here). The same layer should get the same treatment either way, warned once — e.g. drawn live with a single warning.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/render.ts
- size: line
- cause: setup mistake routed through per-frame error reporting
- confidence: sure

## Damage touching only a tile's gutter does not cancel that tile's part bake
- where: packages/core/src/core/layers/tileSplit.ts:135 (damaged)
- scenario: a part-baked tile's bake covers `boundsOf(key)` plus `GUTTER` texels on each side. A damage box that ends exactly at, or just short of, the tile's edge but overlaps its gutter fails the strict overlap test against `boundsOf`, so the half-baked tile keeps its stale gutter texels and bilinear sampling at the seam shows the old content. The overlap test should widen the bounds by `GUTTER / texelsPerUnit`. (Whether the pyramid's own `dirty` makes the same cut is outside this area.)
- evidence: read
- severity: low
- size: line
- cause: overlap tested against bounds without gutter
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
