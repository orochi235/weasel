## A retained pan can paint outside a renderer’s viewport
- where: packages/renderer/src/retain/RetainedSurfaces.ts:370 (pixelsOf)
- scenario: Create a renderer with an existing WebGL context whose backing buffer is 800 pixels wide, pass renderer dimensions of 400 × 300, and leave setTarget unset. Retain a rectangle spanning x=0–380 and pan it right by 40 whole pixels. Retention can reuse the fully captured rectangle and composite it through x=421, including outside the renderer’s 400-pixel viewport. The ordinary draw clips at x=400. The default canvas pass has no scissor, and compositeOver replaces the original viewport with the moved rect.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/draw/effects.ts
- size: function
- cause: composite viewport replaces the only viewport boundary
- confidence: sure

## A finite effect around a custom vertex shader can repeat its geometry per retained tile
- where: packages/renderer/src/retain/tileCull.ts:30 (boxTree)
- scenario: On a 2048 × 1024 canvas, put a registered shader whose vertex stage positions a quad in clip space inside a group with a finite blur, and retain the group. Its unknown geometry bound keeps the group in both retained tiles, but the group’s effect buffer uses each tile window plus the blur reach as its viewport. A quad occupying the center half of clip space then appears once per tile, whereas drawing the same effect group without retention places one quad in the center half of the canvas.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/paintedBounds.ts
- size: design
- cause: whole-command culling preserves commands without preserving their effect viewport
- confidence: sure

## A retained SVG image reports an unbounded draw size and can keep an oversized raster
- where: packages/renderer/src/retain/RetainedSources.ts:14 (addBitmap)
- scenario: Draw one SVG at thumbnail size and at a larger size until the vector raster has regrown after a shrink and established a size floor. Then remove the large view and keep the thumbnail in a retained group. A normal thumbnail draw reports its finite device-pixel size, which lets the vector raster expire the floor after the large view stops drawing. The retained draw saves only the bitmap identity, so every cache hit calls noteDrawn without a size and records Infinity on both axes. vectorRaster.floorIdle then keeps counting the thumbnail as a large draw, preventing the oversized bitmap from shrinking while that thumbnail remains retained.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/draw/retained.ts
- size: function
- cause: retained source records discard the measured draw size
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
<!-- done: 3 findings, files read: 10 -->
