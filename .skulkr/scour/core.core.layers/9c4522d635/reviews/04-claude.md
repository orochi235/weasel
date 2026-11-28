## A tile costing more than one frame's budget never finishes: baking a second tile cancels the first's parts every frame
- where: packages/core/src/core/layers/tileSplit.ts:108 (createTileBakes → bake)
- scenario: dense tiled layer whose tiles cost ~30 ms each, 10 ms budget. `TilePyramid.run` (packages/tiles/src/pyramid.ts:127-135) keeps calling `bake` for the next key while `baked < budget.tiles` and time remains, counting a null (part-baked) answer as baked. The part loop often exits early with time still left (`did > 0 && est > left` → push back, `break`), so `run` calls `bake(B)`, and `part.id !== id` cancels tile A's part with its finished parts. Next frame A is first in the bake order again (still missing), cancels B, and restarts A from a full `todo`. A only ever gets one frame's worth of work, so it never completes: the tile stays missing, `inFlight`/`pending` keep `owesFrame()` true, and the canvas repaints forever. Should: keep A's progress (refuse or queue another key while a part is in flight, or keep one part per tile).
- evidence: read (tileSplit.ts bake, pyramid.ts run/bakeOrder)
- severity: high
- fix: packages/core/src/core/layers/tileSplit.ts, packages/core/src/core/layers/tileHost.ts
- size: function
- cause: single in-flight part slot cancelled by any other key
- confidence: likely

## Live draw-through during an edit paints over the stale tile instead of replacing it, so moved or deleted content ghosts
- where: packages/core/src/core/layers/tileHost.ts:148 (createTileHost → layerFrame)
- scenario: tiled layer with `damage`; user drags a shape inside one tile. The damaged tile is marked stale but `pyramid.run`'s `drawsFor` still lists it in `frame.draws` at alpha 1 (pyramid.ts:235-237), so `out` holds its quad with the shape at its old position. The host then pushes `{ clip: editing bounds, children: draw(view) }` on top, which draws the new position but never covers the old pixels. The shape shows twice (or a deleted shape stays visible) until the tile rebakes after the edit holds still. Should: drop the quads of the `editing` keys (or clear under the clip) when drawing through them.
- evidence: read
- severity: medium
- size: function
- cause: stale quads kept under the draw-through clip
- confidence: likely

## A tiled layer's options other than `tilePx` are read once: later `maxLevel`, `fadeMs`, `floorTiles` and `bounds` are dropped
- where: packages/core/src/core/layers/tileHost.ts:94 (createTileHost → pyramidFor)
- scenario: a layer declares `tiles: { maxLevel, bounds: () => docBounds }` inline, so each render passes a new `TileOptions`. The pyramid is built from the first frame's `opts` and only rebuilt when `tilePx` changes; `floor` closes over that first `opts`, so `opts.bounds` is the first render's closure (stale document bounds → floor tiles cover the old extent, or none if it was null at first), and a changed `maxLevel`/`fadeMs`/`floorTiles` never takes effect. Should: read the current options each frame (keep `opts` on `LayerTiles` and update it), rebuilding where the pyramid needs it.
- evidence: read
- severity: medium
- size: function
- cause: options captured at pyramid creation
- confidence: sure

## `gateLayer` does not hide a tiled layer: its baked tiles keep painting while `visible()` is false
- where: packages/core/src/core/layers/gateLayer.ts:24 (gateLayer)
- scenario: `gateLayer({ layer: { ..., tiles: { damage } }, visible })`. The gate works by `draw` returning `[]`, but `drawLayers` sends a layer with `tiles` through `drawTiledLayer` → `tileHost.layerFrame`, which draws the tiles it already holds. With no `deps` on the wrapped layer nothing stales them, so the hidden layer stays on screen indefinitely (hit-testing is gated, so it shows but cannot be hit). With `deps`, the `visible()` entry stales every tile, but stale tiles are still drawn until each rebakes (several frames under the 4-tiles budget), then rebake as empty, and all rebake again when it is shown. Should: gate the tiled path too (e.g. `drawLayers`/the wrapper skip the layer when hidden, or strip `tiles`' output).
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/gateLayer.ts, packages/core/src/core/layers/render.ts
- size: function
- cause: gate implemented only in `draw`, tiles bypass it
- confidence: likely

## The tile budget is exceeded by one tile and `FLOOR_MS` per extra tiled layer
- where: packages/core/src/core/layers/tileHost.ts:131 (createTileHost → layerFrame)
- scenario: 6 tiled layers, default budget 4 tiles / 10 ms. Once the first layers spend it, every later layer still gets `tiles: Math.max(1, …)` and a part bake always takes at least `FLOOR_MS`, so a frame bakes up to 4 + 5 tiles (and the GPU work the `tiles` cap exists to bound). `DEFAULT_TILE_BUDGET` documents 4 tiles "at most" for the canvas. Should: skip baking for a layer when the shared budget is spent (still draw from held tiles).
- evidence: read
- severity: low
- size: line
- cause: per-layer floor of one tile on a shared budget
- confidence: likely

## A screen-space layer with `tiles` logs `console.error` every frame and paints nothing
- where: packages/core/src/core/layers/render.ts:271 (drawTiledLayer)
- scenario: a consumer adds `tiles` to a `space: 'screen'` layer. `drawTiledLayer` throws into `onLayerError` on every frame, so the default reporter prints an error per paint (60/s) and the layer vanishes. This is a setup mistake the frame loop meets on every paint, which elsewhere goes through `warnLayersOnce`; the layer could draw live like the `effects` case. Should: warn once and draw it live.
- evidence: read
- severity: low
- size: line
- cause: setup error reported as a per-frame draw failure
- confidence: sure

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

<!-- done: 6 findings, files read: 13 -->
