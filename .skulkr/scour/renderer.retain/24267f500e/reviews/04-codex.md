## A retained fragment-coordinate shader restarts its coordinates at every tile
- where: packages/renderer/src/retain/RetainedSurfaces.ts:263 (reserve)
- scenario: On a 1600-pixel-wide canvas, retain a full-width GLSL shader whose solid color changes at gl_FragCoord.x = 1200 and which does not read u_fragOrigin. Treating its bounds as unbounded still sends it through 1024-pixel scratch tiles. The second tile's fragment X starts at zero, so the expected color change never appears.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/draw/retained.ts
- size: design
- cause: unbounded geometry and dependence on framebuffer coordinates share one bounds result
- confidence: sure

## Tile-only rendering keeps every distinct text layer's GPU buffers
- where: packages/renderer/src/retain/bakeTile.ts:39 (drawTile)
- scenario: Use a renderer to bake successive tiles containing text-layer commands with fresh texts arrays, releasing each resulting tile, without calling render on the canvas. Each bake can upload a new text layer, but neither bake path advances or sweeps the text-layer cache. Instance buffers keep accumulating until disposal even though their baked output has been released.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/draw/textLayer.ts
- size: function
- cause: tile draws omit the text-layer cache's frame cleanup
- confidence: sure

## A released tile remains visible inside an unchanged retained group
- where: packages/renderer/src/retain/TileTextures.ts:95 (release)
- scenario: Bake a tile, render it inside a retained group, release the tile, and render the same command array again. A released TileDrawCommand is documented to draw nothing. The live texture is removed, but the retained lookup still hits and composites the old pixels without consulting textureOf.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/retain/RetainedSurfaces.ts
- size: function
- cause: tile release does not invalidate retained pixels that sampled it
- confidence: sure

## Rounded backing dimensions can crop retained content along the Y axis
- where: packages/renderer/src/retain/contentBounds.ts:34 (snapOut)
- scenario: At DPR 1, use a 100.49 by 1000 CSS pixel canvas and retain a small rect at CSS y=900. The backing dimensions are 100 by 1000. The retained bounds convert both axes with 100/100.49, predicting a Y near 896 even after slack, while the ordinary viewport still draws at Y=900. The retained texture misses the rect. The same single-scale assumption also affects the device-pixel shift for vertical pans.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/retain/RetainedSurfaces.ts, packages/renderer/src/retain/tileCull.ts, packages/renderer/src/draw/effects.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: the horizontal device scale is applied to both axes
- confidence: sure

## Repeated tile bakes keep effect targets for every size used
- where: packages/renderer/src/retain/bakeTile.ts:88 (BakedTiles.bake)
- scenario: Use bake on a standalone renderer across different tile sizes with groups that run effects. Release the tiles and call idle. Effect targets created for each distinct size remain in EffectTargets because only canvas render calls reclaim, and idle frees only the tile scratch. Retrying bakes that throw inside effects can also allocate an additional target on each attempt at the same size because the previous loan is never reclaimed.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/effects/EffectTargets.ts
- size: function
- cause: tile bake frames skip effect-target reclamation
- confidence: sure

## Tile-only rendering never drains the image cache's pending GPU deletions
- where: packages/renderer/src/retain/bakeTile.ts:88 (BakedTiles.bake)
- scenario: Bake many tiles from short-lived image sources on a renderer used only for baking. When a source is collected, the image-cache finalizer moves its GPU texture to pendingDeletes. Subsequent bakes never advance that cache's frame or drain the queue, so those textures accumulate even after the baked tiles are released.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: tile bake frames omit image-cache housekeeping
- confidence: sure

## Retention can allocate a pan margin larger than the device allows
- where: packages/renderer/src/retain/RetainedSurfaces.ts:368 (fitSurface)
- scenario: On a device limited to 4096 texels per side, render a wide retained solid background on a 4000-pixel-wide canvas, then pan far enough to expose an undrawn strip. The widened window is 5000 pixels wide. If the byte budget fits it, reserve allocates one 5000-wide destination texture despite the limit. Tiling the 1024-wide scratch cannot make the destination valid, so the retained group can disappear when it should draw through or fall back to the buffer-sized surface.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/RetainedSurfaces.ts
- size: function
- cause: surface admission checks bytes but omits the maximum texture dimension
- confidence: sure

## A uniform-free effect remains aliased to the retained key
- where: packages/renderer/src/retain/retainedKey.ts:44 (keepKey)
- scenario: Reuse the outer retained group's children and update the program of its own effect object from a pass-through program to an invert program. With no optional uniforms map, keepKey stored the effect object itself. Both keys now read the new program id, so sameKey reuses the pass-through pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainedKey.ts
- size: line
- cause: effect descriptors are copied only when they have uniforms
- confidence: sure

## Retained bounds miss transparent pixels made visible by an isolated color matrix
- where: packages/renderer/src/retain/contentBounds.ts:28 (contentBox)
- scenario: Place an isolated group containing a 10×10 rect inside a retained group. Give the isolated group a color matrix with positive alpha and red biases. The ordinary isolated composite applies the matrix to transparent texels too, so it paints into the padding of its 64-pixel-rounded effects target. The retained bounds use only the original rect and slack and cut off the visible padding.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: painted bounds omit alpha generated by a composite's color bias
- confidence: sure

## Oversized bakes return a tile backed by an invalid GPU target
- where: packages/renderer/src/retain/TileTextures.ts:60 (scratchFor)
- scenario: Request an 8192-texel tile on a WebGL2 context with a 4096 texture and renderbuffer limit. The scratch allocation and resolve destination exceed device limits. GL reports errors without throwing, and bake still returns a live tile handle even though it contains no valid image. The incremental allocation path likewise has no size check.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/bakeTile.ts
- size: function
- cause: bake dimensions are never checked against device limits
- confidence: sure

## Redraws at one sample count keep the other count's idle scratch allocated
- where: packages/renderer/src/retain/RetainedSurfaces.ts:300 (endFrame)
- scenario: Draw a large multisampled retained group once and then reuse it every frame. Also redraw a single-sampled retained group inside an effects buffer each frame. The single-sampled redraw keeps the global redrawn count positive, and the reused multisampled group's rect still counts as scratch demand. Its unused multisampled scratch never gets freed while both groups remain visible.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/RetainedSurfaces.ts
- size: function
- cause: scratch cleanup counts lookups as demand and uses a global redraw counter
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainedKey.ts

<!-- done: 11 findings, files read: 6 -->
