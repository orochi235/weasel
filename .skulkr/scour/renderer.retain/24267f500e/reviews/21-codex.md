## A clip can erase a retained isolated edge that direct rendering shows
- where: packages/renderer/src/retain/contentBounds.ts:30 (contentBox)
- scenario: On a 4× MSAA canvas at DPR 1, draw an isolated solid rectangle ending at x=10.6 under a clip starting at x=10.75. The isolated buffer samples pixel 10 at its center, x=10.5, and the clip can accept the pixel's rightmost MSAA sample when that buffer is composited. Adding retain produces an empty surface because contentBox intersects the disjoint geometric bounds before adding pixel slack. The retained draw should preserve the same partially covered pixel as the direct draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: function
- cause: geometric clipping before accounting for resolved pixel coverage
- confidence: sure

## Starting an incremental bake can lose the shared framebuffer binding when allocation fails
- where: packages/renderer/src/retain/bakeTile.ts:118 (BakedTiles.begin)
- scenario: A WebGL context is shared with a caller that has a framebuffer bound. Starting a large incremental bake within the reported side limit can fail the scratch framebuffer completeness check under memory pressure. WebGL target creation has already bound its framebuffer and then bound null by that point. Because ownScratch runs outside offscreen, the exception also bypasses restoration of the renderer's canvas viewport and scissor, unlike an allocation failure from bake. The next caller drawing to the canvas can clear or draw in the wrong rect.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: scratch allocation outside the framebuffer restoration guard
- confidence: sure

## Reusing an effect's mutable texture selector can leave its old texture on screen
- where: packages/renderer/src/retain/retainedKey.ts:52 (keepUniforms)
- scenario: Register two textures up front and give a retained group's own effect a sampler uniform backed by a selector initialized as `const selected = { id: first.id }`. Render, then set `selected.id = second.id` and render with the same immutable children. The selector typechecks as a texture uniform, and the texture registry does not change. The retained key shares the selector object, so both keys now read the second id and the group keeps pixels from the first texture. The saved key needs the id used at draw time.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: texture uniform snapshot retains a live object
- confidence: sure

## A retained draw can miss a registered image that the texture cache now holds
- where: packages/renderer/src/retain/RetainedSources.ts:32 (RetainedSources.stale)
- scenario: Register a loaded HTML image, change its src, and first render a retained pattern while that replacement is loading and before this renderer has uploaded the id. The retained pattern stores no pixels and records an undefined shown token. Once the replacement loads, bake a tile on the same renderer that samples the id, then start another src load before the next canvas render. The registered texture cache now holds the tile bake's uploaded picture and would draw it even while the element loads. The retained surface keeps the blank result because showsOther returns false while the element has no complete picture.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/cache/GLTextureCache.ts
- size: function
- cause: source readiness check omits changes in the texture cache
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSources.ts
packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainScratches.ts
packages/renderer/src/retain/retainStamp.ts
packages/renderer/src/retain/retainedKey.ts
packages/renderer/src/retain/tileCull.ts
<!-- done: 4 findings, files read: 10 -->
