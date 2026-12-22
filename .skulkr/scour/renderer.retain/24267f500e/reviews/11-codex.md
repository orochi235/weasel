## A pan past the cached window can redraw every frame when the margin exceeds the device limit
- where: packages/renderer/src/retain/RetainedSurfaces.ts:207 (lookup)
- scenario: Render a viewport-wide retained drawing on a canvas whose width is near the maximum texture side. Pan it by whole device pixels with ample retained budget. Reserve cuts the expanded window back to the viewport because the texture exceeds the device limit. On every subsequent moving frame that needs fresh pixels, lookup offers the same impossible margin and redraws again. It should recognize the refused margin and draw straight through until the view holds.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/RetainedSurfaces.ts
- size: line
- cause: margin refusal checks budget only
- confidence: sure

## A legal texture size can exceed the tile scratch framebuffer's renderbuffer limit
- where: packages/renderer/src/retain/TileTextures.ts:78 (requireSide)
- scenario: On WebGL2 with MAX_TEXTURE_SIZE 16384 and MAX_RENDERBUFFER_SIZE 8192, bake a 9000-texel tile. Both bake and begin pass the size check. glTargets.createTarget needs a stencil renderbuffer even with antialiasing off, so the scratch framebuffer is incomplete and the API can return a tile without the drawn pixels. The supported tile side must account for the attachments used by scratch.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/TileTextures.ts, packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: design
- cause: texture limit used for renderbuffer-backed scratch
- confidence: sure

## A failed incremental draw leaves partial color available to finish
- where: packages/renderer/src/retain/bakeTile.ts:130 (BakedTiles.begin)
- scenario: Start an incremental bake and draw a valid command list, then draw a second list with a path that has already been flushed before a later command throws, for example when entering the eighth nested clip. drawInPass clears only stencil on error. The bake stays open, so retrying the second list after fixing the clips can draw its translucent prefix twice, and finish can publish the incomplete tile. Invalidate the bake on failure or make each draw atomic.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/bakeTile.ts
- size: function
- cause: failed color pass leaves the incremental bake open
- confidence: sure

## An incremental bake rereads its original view matrix on every draw
- where: packages/renderer/src/retain/bakeTile.ts:111 (BakedTiles.begin)
- scenario: Begin a tile bake with a world-to-tile matrix, draw the first chunk, then reuse the same GlMat3 for the next tile's origin while both bakes are open. The first bake's later chunks use the second tile's world transform for world-unit gradients and patterns. Capture the tile's view when begin is called so all chunks use the same paint coordinates.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/bakeTile.ts
- size: line
- cause: mutable view shared across calls
- confidence: sure

## A retained effect can freeze uniform array slots supplied by an earlier group
- where: packages/renderer/src/retain/retainedKey.ts:118 (sameUniforms)
- scenario: Draw two groups using the same effect program with a float uniform array of two slots. The first supplies both slots. The second is retained, supplies only slot zero, and reads slot one in the shader. ShaderUniform documents that a short upload leaves remaining slots as they were. Change slot one in the first group on the next frame. A direct draw of the second group would read the updated slot, but its retained key compares equal and it keeps the old pixels. Retention needs the effective uniform values or must bypass effects with inherited uniform state.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainedKey.ts, packages/renderer/src/draw/retained.ts
- size: design
- cause: key compares supplied uniforms only
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainScratches.ts
packages/renderer/src/retain/retainStamp.ts
packages/renderer/src/retain/retainedKey.ts

<!-- done: 5 findings, files read: 8 -->
