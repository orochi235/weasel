## Abandoned frames retain damage feeds after their layers are gone
- where: packages/core/src/core/layers/tileHost.ts:300 (abandonFrame)
- scenario: A document's tiled layer drains its scene-specific damage feed, then a later layer's error callback throws and abandons the frame. Switch documents before the next frame. The successful frame removes or replaces the old layer, but never asks its old feed again. The renderer's host keeps that feed and its saved boxes in `carried` until disposal. Repeating this with new documents can retain unbounded old feeds, even when the feeds drained empty arrays.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: carried damage is retired only when the same feed is read again
- confidence: sure

## A failed split-bake finish leaves a phantom bake in the pyramid
- where: packages/core/src/core/layers/tileSplit.ts:182 (createTileBakes)
- scenario: A costly tile starts on one frame and reaches `finish()` on a later frame, where allocation or resolve throws. The renderer ends the bake even on a throw, and the split baker has already cleared `part`. The pyramid sees an exception while polling an existing bake and keeps its ledger entry. Panning away leaves that entry with no work that can complete or prune it. A subsequent edit can mark it dirty, causing a future bake of the same key to arrive stale even though it started after the edit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the finish exception skips the restart notification
- confidence: sure

## Tiled layers bake screen-position shaders at tile-local coordinates
- where: packages/core/src/core/layers/tileHost.ts:136 (bakeWithoutBackdrop)
- scenario: A world layer draws a registered shader whose color depends on raw fragment coordinates, such as alternating screen-pixel bands over a world rectangle. Its live draw uses the destination's coordinates. With tiles enabled, each bake evaluates the shader in its own target, with the origin reset for each tile, then the host pans and scales those baked bands as world content. The result changes phase under a pan and can restart at tile boundaries. The renderer's retained-group path already identifies raw fragment position reads and draws them directly.
- evidence: read
- severity: medium
- fix: packages/renderer/src/index.ts
- size: function
- cause: the tile eligibility check misses destination-position-dependent shaders
- confidence: sure

## The bounds option incorrectly says a layer without a floor has no stand-ins
- where: packages/core/src/core/layers/tiles.ts:35 (TileOptions.bounds)
- scenario: Omit `bounds`, let the layer bake at zoom 1, then zoom to 2 before the new tiles are ready. The pyramid can render the held zoom-1 tiles as stand-ins. It can also use coarser prefetches without a floor. The option's documentation says nothing stands in until the requested tile is baked.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the option comment conflates pinned floor tiles with all stand-ins
- confidence: sure

## Updating and resubmitting a tile budget object leaves the old limits in force
- where: packages/core/src/core/layers/tileHost.ts:307 (setBudget)
- scenario: A caller creates a host with a mutable `TileBudgetOptions` object, sets its `tiles` to 0 from a pause control, and passes it to the host's public `setBudget` method. The host keeps baking at the old limit despite the method's promise to use the submitted budget from the next frame.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the identity guard skips rereading mutable options
- confidence: sure

## An abandoned frame can dispose the previous frame's tiles
- where: packages/core/src/core/layers/tileHost.ts:92 (pyramidIn)
- scenario: A layer has a warm 512-texel pyramid. A frame tries a 256-texel setting, then a later layer's error callback throws. The host abandons the frame, but the 512-texel textures were already released and the layer now points at the 256-texel pyramid. If the next frame restores the 512-texel setting, it starts cold and can show blanks while rebaking. The abandonment contract says every layer keeps its tiles.
- evidence: read
- severity: low
- fix:
- size: design
- cause: layer replacement releases the old pyramid before the frame commits
- confidence: sure

## Disposing a tile host leaves its last frame's damage feeds referenced
- where: packages/core/src/core/layers/tileHost.ts:310 (dispose)
- scenario: Draw a tiled scene with a damage feed, finish the frame, and dispose the host while retaining the renderer. The renderer can still keep the host through `tileHostOf`'s registry. Disposal clears `carried` and the layer map, but `damageRead` still retains the last feeds and their saved results until the host opens another frame or is collected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dispose omits the frame-local feed map
- confidence: sure

## Files read

packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileQuads.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 7 findings, files read: 6 -->
