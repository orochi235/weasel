## A failed frame retains retired damage feeds for the lifetime of the host

- where: packages/core/src/core/layers/tileHost.ts:300 (abandonFrame)
- scenario: A frame reads a tiled scene's damage, then a later layer throws out of frame construction. The app switches to another scene before retrying. The old scene's feed never runs again, so the host retains it and the state its callbacks close over. Repeating this sequence accumulates retired scenes. The host only needs to retain pending damage for feeds that can still be used.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: abandoned damage is keyed by strong references and only removed when read again
- confidence: sure

## Retrying a failed frame can lose the original screen-pixel reach of damage

- where: packages/core/src/core/layers/tileHost.ts:202 (damageOf)
- scenario: Two layers share a feed whose `reachPx` looks up stroke widths for boxes from its latest `since()` result, as allowed by `TileDamage`. The first layer drains damage from a thick stroke near a tile edge and the frame aborts before the second layer. On retry `since()` returns no new edits and resets its lookups. The carried box still arrives at the second layer, but its old reach is gone, so a neighboring tile with the old stroke can stay fresh.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replay retains boxes while re-reading per-batch reach metadata
- confidence: sure

## A retired layer's reservation can block the first bake of a frame

- where: packages/core/src/core/layers/tileHost.ts:274 (layerFrame)
- scenario: With the default finite time budget, layer B waits after layer A spends the previous frame's bake budget. Hide B before the next frame while A still has missing tiles. A sees B's reservation and cannot bake, B never runs, and only endFrame removes B from the queue. With baking enabled and tiles wanted, that frame should still get its documented first bake.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/render.ts
- size: design
- cause: a reservation blocks earlier layers before the host knows whether its owner participates
- confidence: sure

## Repeated frame failures can grow one feed's pending damage without a bound

- where: packages/core/src/core/layers/tileHost.ts:346 (joinDamage)
- scenario: A tiled editor keeps receiving local edits while frame construction repeatedly fails after it reads the scene damage feed. The scene caps its queue at 256 boxes, but the host drains it each attempt and concatenates the previous attempt's boxes on every retry. Pending damage can grow for the entire failing session and each retry copies it again. A bounded replay queue can conservatively switch to `'all'`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replay merges batches without a cap
- confidence: sure

## Switching a layer into a plane can reuse pixels drawn for the old coordinate space

- where: packages/core/src/core/layers/tileHost.ts:126 (refreshTileLayer)
- scenario: A consumer toggles `TileOptions.plane` on, and its draw follows the documented `dims.inPlane` flag to choose plane-local coordinates. At a camera position where the new plane view initially equals the old view, the options change still changes what draw would produce. With the same damage feed and unchanged content deps, the host keeps all prior tiles fresh. It can also finish an in-flight tile using the old draw mode for its first parts and the new mode for the rest.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the bake cache omits the draw coordinate mode
- confidence: sure

## Tiled screen-width strokes become thinner on high-DPI canvases

- where: packages/core/src/core/layers/tileSplit.ts:113 (drawn)
- scenario: At view scale 1 and DPR 2, a scene path with stroke width `{ px: 8 }` draws eight CSS pixels wide live. The host selects level 1 and bakes through scale 2, but the bake treats each texel as a CSS pixel. The renderer resolves the width against that transform, putting eight texels in the texture, which display as four CSS pixels at level 1. An edited region drawn live beside the settled tiles then shows the same stroke at two widths, even at an exact tile level.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts, packages/renderer/src/retain/bakeTile.ts
- size: design
- cause: tile baking uses texel scale as CSS scale for screen-sized paint
- confidence: sure

## An effects group's internal blend needlessly forces its tiled layer live

- where: packages/core/src/core/layers/tileHost.ts:82 (needsBackdrop)
- scenario: A tiled consumer layer returns a blur group whose children paint a mark and cut a hole with `destination-out`. The renderer paints those children to the effect's own surface, so the cut cannot touch the layer's backdrop. The host treats the group as transparent to backdrop reads unless the caller also sets `isolate`, disables tiling, and keeps drawing the layer live.
- evidence: read
- severity: low
- fix:
- size: function
- cause: backdrop detection omits the render-target boundary created by runnable effects
- confidence: sure

## A repeated unknown layer id gets contradictory warnings

- where: packages/core/src/core/layers/unknownOrderIds.ts:12 (warnBadOrderIds)
- scenario: A caller leaves two references to a removed layer in `layerOrder`. The first reference triggers the unknown-id warning saying it orders nothing. The second triggers a warning saying that layer draws once at its first place, although neither reference draws anything.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the duplicate warning assumes the id resolves to a layer
- confidence: sure

## Files read

packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileQuads.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 8 findings, files read: 6 -->
