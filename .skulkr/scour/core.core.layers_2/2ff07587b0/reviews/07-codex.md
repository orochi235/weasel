# `core.core.layers_2`

**Commit** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Correctness across live, cached, and stand-in render paths

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 3 | 3 |

## LAYERS-STALE-STANDIN — Live edits can ghost or double-paint over stand-in tiles

**Location** `packages/core/src/core/layers/tileHost.ts:145`  
**Severity** Medium

**Behavior.** Editing translucent content while a tile is fading in can leave the previous position visible and make unchanged content look darker inside the edit region.

**Evidence.** The host drops draws whose source texture ID is stale, then draws the live layer over the stale tile’s world bounds. `packages/tiles/src/pyramid.ts:289`–`324` can emit several draws covering those same pixels, including a coarser texture under a fading tile. A stale fading tile and a clean coarse texture can coexist when damage lands in the finer tile’s world-space gutter, which extends across an internal boundary of the coarse tile. The coarse draw survives the ID filter and stays underneath the live draw. The edit region is therefore composited over cached pixels that the live draw is supposed to replace.

## LAYERS-ABANDONED-BAKE — Live zoom can keep an idle canvas repainting

**Location** `packages/core/src/core/layers/tileHost.ts:134`  
**Severity** Medium

**Behavior.** Zooming past a layer’s `maxLevel` while a tile is partly baked can keep the canvas redrawing after the camera stops and retain the unfinished bake’s GPU buffer.

**Evidence.** `packages/tiles/src/pyramid.ts:105`–`107` returns `live: true` without invoking the bake callback. The host sets `owes` from `l.bakes.inFlight` before returning live commands and leaves the partial bake intact. `packages/core/src/canvas/useCanvasPaint.ts:154` requests another redraw whenever `owesFrame()` is true. Every subsequent frame at that zoom follows the same live branch, with no opportunity to finish the bake. `endFrame()` calls `baker.idle()`, which drops the shared scratch buffer, while the partial bake owns a separate buffer.

## LAYERS-SHARED-BYTE-CAP — Visible tiles can exceed the canvas-wide byte budget

**Location** `packages/core/src/core/layers/tileHost.ts:89`  
**Severity** Medium

**Behavior.** With several visible tiled layers and a tight GPU budget, the host can hold more tile texture memory than the configured canvas-wide limit, even after baking settles.

**Evidence.** The host divides `bytes` by the number of layers and gives each pyramid that share. In `packages/tiles/src/pyramid.ts:115`–`123`, coarsening stops when the next level would cover the same number of tiles. The pyramid still bakes the visible tiles, and `packages/tiles/src/cache.ts:134`–`144` protects textures drawn in the current frame from eviction. For example, if the budget fits one texture and two same-sized layers each need one visible tile, each pyramid retains its visible texture. The host has no fallback for a layer whose minimum visible set exceeds its share, so the two textures remain resident.

## Files read

- `packages/core/src/core/layers/unknownOrderIds.ts`
- `packages/core/src/core/layers/tileHost.ts`
- `packages/core/src/core/layers/tiles.ts`
- `packages/core/src/core/layers/retain.ts`
- `packages/core/src/core/layers/tileSplit.ts`

<!-- done: 3 findings, files read: 5 -->
