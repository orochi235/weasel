## Retained image pixels survive a switch to mipmapped sampling
- where: packages/renderer/src/retain/RetainedSources.ts:25 (RetainedSources.stale)
- scenario: Draw a detailed bitmap whole in a retained group at 1.5 source texels per device pixel with the default auto minification. Then add a separate, more strongly minified draw of the same bitmap. That draw builds the bitmap's mipmaps. A fresh whole-image draw at 1.5 texels per pixel now uses those mipmaps, but the retained group continues to composite its original bilinear pixels. Moving the group fractionally or forcing a redraw can visibly switch the filtering.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/image.ts, packages/renderer/src/cache/GLImageCache.ts, packages/renderer/src/draw/retained.ts
- size: design
- cause: mipmap availability changes sampling without invalidating retained pixels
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

<!-- done: 1 findings, files read: 10 -->
