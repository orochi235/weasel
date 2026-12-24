## Retained effects and patterns keep the old pixels after a registered image changes source
- where: packages/renderer/src/retain/retainStamp.ts:12 (retainStampFor)
- scenario: Register a fully loaded HTMLImageElement as an effect sampler or repeating texture paint, render a retained group, then load a second image into that same element and render again with the same handle and children. GLTextureCache detects and uploads the replacement on a direct draw, but the retained stamp only checks the texture registry version, which stayed fixed. The retained group keeps showing the first image.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textures/registerTexture.ts, packages/renderer/src/retain/RetainedSurfaces.ts
- size: design
- cause: registry version omits registered image content changes
- confidence: sure

## A retained bitmap pattern can keep painting after its bitmap is collected
- where: packages/renderer/src/retain/retainStamp.ts:15 (retainStampFor)
- scenario: Paint a retained group through an image pattern whose src came from bitmapSrc, then drop the maker's last reference to the bitmap without changing the commands. After collection, resolveImage's weak texture owner can no longer return the bitmap. The name finalizer removes it without advancing bitmapNameGeneration, and patternBatch does not add it to the retained bitmap dependencies. The group still composites the old pattern where a direct draw would now find no image.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/bitmapNames.ts
- size: line
- cause: weak name removal skips generation invalidation
- confidence: sure

## An on-screen retained image pattern becomes eligible for idle eviction
- where: packages/renderer/src/retain/RetainedSurfaces.ts:182 (lookup)
- scenario: Keep a retained group with a URL-backed image pattern visible while other images load. Once the group starts reusing its surface, its pattern stops calling getImageBitmap and stops refreshing the source's readAt. On a later over-budget image load the cache treats the still-visible pattern as idle and evicts it. resolveImage removes the registry entry, so the next frame redraws the group without the pattern while the image reloads. A direct draw of the same group keeps the source active between budget passes.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/patterns/resolveImage.ts
- size: design
- cause: cache hits skip visibility bookkeeping for pattern sources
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

<!-- done: 3 findings, files read: 8 -->
