## Abandoned damage feeds stay referenced after their layers are removed
- where: packages/core/src/core/layers/tileHost.ts:300 (abandonFrame)
- scenario: A tiled layer drains a scene's damage feed, then a later layer error aborts the frame. Replace the scene or remove the tiled layer before the next successful paint. Closing that paint frees the old tiles, but the host still holds the previous feed and its damage boxes. Repeating this with different scenes grows the map for the life of the renderer, even when each aborted drain returned an empty array. Feeds with no remaining pyramids should be eligible for collection.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: carried damage has no cleanup when a feed loses its last layer
- confidence: sure

## A layer waiting for damage to settle can consume the whole canvas bake turn
- where: packages/core/src/core/layers/tileHost.ts:274 (layerFrame)
- scenario: Warm two tiled layers, then pan the first layer into uncached territory while dragging an object in the second layer. With the default finite time budget, once the second layer reserves a turn, the first layer gets zero bake requests. If the second layer only needs to rebake tiles dirtied by the current drag update, TilePyramid counts them as pending but will not ask for a bake yet. The entire frame ends without starting a tile even though the first layer has eligible work.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: exclusive time reservation for a layer with pending but ineligible work
- confidence: sure

## Raw fragment coordinates restart at each baked tile
- where: packages/core/src/core/layers/tileHost.ts:136 (bakeWithoutBackdrop)
- scenario: Enable tiles for a world layer containing a registered shader like the renderer's raw-coordinate example, which colors pixels using fract(gl_FragCoord.x / 7.0). The backdrop check accepts it and each bake draws to a separate framebuffer starting at x = 0. Neighboring tiles restart the stripe pattern, and panning moves the pattern with the tiles. A live draw keeps the fragment coordinate in the destination buffer, as the renderer already does for this shader with retained surfaces.
- evidence: read
- severity: medium
- fix: packages/renderer/src/index.ts
- size: design
- cause: the tiling eligibility check ignores shaders that read destination pixel coordinates
- confidence: sure

## A local blend inside an effect group disables tiling for the entire layer
- where: packages/core/src/core/layers/tileHost.ts:84 (needsBackdrop)
- scenario: A tiled world layer draws a shape and an eraser with destination-out inside a group with a working blur effect. The renderer draws that group's children into the effect's own surface, so the eraser only reads the local shape. The host treats the eraser as reading the layer backdrop, clears the pyramid and permanently draws the unchanged layer live. This group can be baked into tiles.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw.ts
- size: design
- cause: backdrop walk recognizes explicit isolation but misses isolation from a runnable effect
- confidence: sure

## Switching between world and plane drawing can reuse tiles baked in the previous mode
- where: packages/core/src/core/layers/tileHost.ts:120 (refreshTileLayer)
- scenario: A consumer layer uses the documented dims.inPlane flag to draw its geometry in the active coordinate space. Toggle its plane option on while the plane coincides with the current canvas view. The tile keys, scene deps and damage source can all stay the same, but the draw now uses the plane branch. Held quads still show the world branch, and a partial bake can continue with the new branch in its remaining parts. The mode change should invalidate the previous bakes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the tile validity check omits the drawing coordinate mode
- confidence: sure

## A duplicate unknown layer ID gets a warning that says it draws
- where: packages/core/src/core/layers/unknownOrderIds.ts:15 (warnBadOrderIds)
- scenario: A consumer repeats a misspelled layer ID in layerOrder. The first occurrence correctly warns that the ID matches no layer, but the second warns that it draws once at its first place. The drawing path drops both occurrences. The duplicate warning should describe the outcome for an unknown ID.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the duplicate branch assumes the layer exists
- confidence: sure

## Files read

packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileQuads.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 6 findings, files read: 6 -->
