## Texture notifications can reenter a tile build before its cache entry exists
- where: packages/renderer/src/patterns/resolveSpec.ts:129 (build)
- scenario: A consumer subscribes to the public texture registry to refresh a swatch synchronously. The first resolution of a hatch registers the bitmap and immediately notifies the subscriber. If the refresh resolves the same hatch, it sees a cache miss, rasterizes again, and issues another notification. This repeats until the stack overflows and can overwrite cached bitmaps without closing them. A synchronous subscriber should see the tile already built. Eviction also notifies between removing the cache entry and closing its bitmap.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textures/registerTexture.ts
- size: function
- cause: synchronous publication during cache mutation
- confidence: sure

## Drawing a pattern swatch can paint outside the tile
- where: packages/renderer/src/patterns/tileGeometry.ts:189 (drawTileShapes)
- scenario: Draw tileGeometry({ kind: 'dots', color: 'red', size: 6, radius: 4 }) translated into a cell of a larger canvas. The wrapped circles include centers at -3 and 9 on both axes, and drawTileShapes paints them without clipping to the 6-by-6 tile. The swatch bleeds into neighboring cells, whereas the same geometry rasterized onto its own 6-by-6 canvas is clipped to the tile.
- evidence: read
- severity: medium
- size: function
- cause: reliance on the raster canvas boundary
- confidence: sure

## Drawing a tile replaces the caller's current canvas path
- where: packages/renderer/src/patterns/tileGeometry.ts:197 (drawTileShapes)
- scenario: A canvas swatch renderer starts a rectangular border path, calls drawTileShapes for a hatch swatch, then strokes the border. The helper's beginPath clears the border and leaves its last hatch segment as the current path. Canvas save and restore preserve styles and transforms but do not preserve the current path. Using a separate path for each tile shape would leave the caller's border intact.
- evidence: read
- severity: low
- size: function
- cause: drawing through the context's current path
- confidence: sure

## A retained group can keep a missing tile after rasterization recovers
- where: packages/renderer/src/patterns/resolveSpec.ts:142 (revive)
- scenario: A retained group holds a resolved hatch handle. The tile is evicted when other tiles are resolved. When the group next draws, the 2D context is temporarily unavailable, so reviving the handle fails and the group retains pixels with the hatch missing. A successful retry requires another texture lookup, but subsequent frames can composite the retained surface without looking up that handle again. Expiring the retry deadline does not change the texture registry version used by retained surfaces, so the fill stays missing until an unrelated invalidation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainStamp.ts
- size: design
- cause: lookup-driven retry behind retained pixels
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts

<!-- done: 4 findings, files read: 9 -->
