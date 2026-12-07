## A released tile remains visible inside a retained group
- where: packages/renderer/src/retain/RetainedSurfaces.ts:173 (lookup)
- scenario: Bake a tile, render it inside a retained group, release the tile, and render the same command list again. A direct draw now skips the tile because its texture is gone. The retained group keeps compositing the baked pixels because tile release changes neither its key nor the frame stamp.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/TileTextures.ts, packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: tile lifetime missing from retained invalidation
- confidence: sure

## Tile drawing leaves its GPU pass open when context construction throws
- where: packages/renderer/src/retain/bakeTile.ts:31 (drawTile)
- scenario: A lazy program lookup throws as the renderer constructs the tile draw context. The scratch pass has already opened, but the exception occurs before the try block, so the pass ends only on successful context construction. On an incremental bake the opening error handler can also free the scratch while the pass still uses it.
- evidence: read
- severity: medium
- size: line
- cause: pass setup outside the cleanup scope
- confidence: sure

## Tiled retained surfaces repeat shaders that read raw framebuffer coordinates
- where: packages/renderer/src/retain/RetainedSurfaces.ts:263 (reserve)
- scenario: Retain a fullscreen GLSL stripe shader that uses gl_FragCoord.x on a 1920-by-1080 drawing buffer. The unbounded classification selects the full buffer, but each scratch tile still starts at its own pixel zero. The stripes restart at x=1024, whereas direct rendering evaluates them continuously across the buffer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/paintedBounds.ts
- size: function
- cause: full bounds do not preserve the framebuffer's coordinate origin
- confidence: sure

## A pan can allocate a retained texture larger than the GPU limit
- where: packages/renderer/src/retain/RetainedSurfaces.ts:368 (fitSurface)
- scenario: On a device limited to 4096 texels per side, pan an opaque layer wider than a 4096-by-1024 buffer so the cache needs its margin. With enough byte budget, reserve accepts a 5120-wide destination. Tiling limits the scratch only, so WebGPU rejects the destination texture and the retained group loses its pixels instead of falling back to a drawable window.
- evidence: read
- severity: medium
- size: function
- cause: margin admission checks bytes only
- confidence: sure

## The path pan verdict ignores screen-space marker paint
- where: packages/renderer/src/retain/movesWithView.ts:38 (commandMoves)
- scenario: A solid stroke uses a registered marker whose fill is a screen-space gradient. A one-pixel pan wholly inside the buffer moves the retained pixels and shifts the gradient along with the marker. In a direct draw the marker moves while the gradient stays anchored to the screen.
- evidence: read
- severity: medium
- size: function
- cause: only the stroke's own paint is inspected
- confidence: sure

## Retained marker pixels survive a marker registry override
- where: packages/renderer/src/retain/RetainedSurfaces.ts:162 (lookup)
- scenario: Render a retained path with an arrow, then register an override for the same marker id that changes the arrow fill. Re-rendering the same children retains the old arrow. The direct marker cache consults markerGeneration, but the retained frame stamp does not.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: marker registry version missing from the frame stamp
- confidence: sure

## Rounded canvas dimensions can put painted rows outside the retained bounds
- where: packages/renderer/src/retain/contentBounds.ts:37 (snapOut)
- scenario: Use a 101-by-1000 CSS canvas at DPR 1.5, giving a 152-by-1500 device buffer. A rectangle from CSS y=900 to 901 draws at device y=1350 to 1351.5 with the normal viewport projection. The retained bounds multiply y by 152/101 and start at device y=1352 even with cull slack. The retained renderer scissors away the entire rectangle.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/retain/RetainedSurfaces.ts, packages/renderer/src/retain/tileCull.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: one axis's CSS-to-device ratio used for both axes
- confidence: sure

## An effect without uniforms stays aliased to the retained key
- where: packages/renderer/src/retain/retainedKey.ts:44 (keepKey)
- scenario: Render a retained group with an effect that takes no uniforms, then assign a different program to that effect descriptor and render with the same children. The saved key sees the same assignment through its aliased descriptor, so sameEffects accepts the new program and keeps the old output. Effect descriptors with uniforms are copied and detect the same change.
- evidence: read
- severity: medium
- size: line
- cause: effect descriptor copied only when uniforms exist
- confidence: sure

## Tile-only baking never reclaims unused effect targets
- where: packages/renderer/src/retain/bakeTile.ts:90 (BakedTiles.bake)
- scenario: An offscreen renderer repeatedly bakes and releases tiles whose effect groups need different offscreen sizes. The bake path resets normal draw state but never calls EffectTargets.reclaim, which the canvas render path calls. The renderer keeps a pool entry for every encountered effect size even after the tiles and their shared scratch have been released.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: tile entry points skip effect-pool maintenance
- confidence: sure

## A cache-hit surface keeps an unused scratch buffer allocated
- where: packages/renderer/src/retain/RetainedSurfaces.ts:300 (endFrame)
- scenario: Redraw a large top-level retained group and a small retained group nested inside effects. On following frames keep the large group unchanged while the nested group redraws. The large multisampled scratch stays allocated indefinitely because the single-sampled redraw contributes to the global redraw count and the cache hit contributes its old dimensions to scratch demand.
- evidence: read
- severity: low
- size: function
- cause: scratch retirement uses the global redraw count and kept-surface dimensions
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainedKey.ts

<!-- done: 10 findings, files read: 6 -->
