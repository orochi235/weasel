## Reusing a retained surface loses the recorded draw size of SVG rasters
- where: packages/renderer/src/retain/RetainedSources.ts:14 (addBitmap)
- scenario: After a vector image has shrunk and regrown, its raster has a scale floor. Keep drawing the bitmap small inside a retained group. The first frame records its finite dimensions, but subsequent cache hits replay only the bitmap identity, so noteDrawn records an infinite size. vectorRaster.ts counts those hits as views that still need the floor, preventing the floor from expiring and the oversized raster from shrinking.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/draw/retained.ts
- size: function
- cause: retained source records discard draw dimensions
- confidence: sure

## A failed image replacement leaves retained intrinsic-size patterns at their old scale
- where: packages/renderer/src/retain/RetainedSources.ts:32 (stale)
- scenario: Register a loaded HTMLImageElement and use it in a repeating pattern with no explicit tile dimensions. Cache the group, then set the image src to a URL that fails. The texture cache intentionally preserves the old uploaded pixels, but patternBatch.ts now reads zero natural dimensions and uses a 1×1 tile extent. showsOther returns false for the failed image, so the retained group keeps the old tile spacing while an ordinary redraw uses the new spacing.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/patternBatch.ts, packages/renderer/src/cache/GLTextureCache.ts
- size: function
- cause: pattern geometry and texture pixels use different image state
- confidence: sure

## Panning a retained group completely offscreen keeps its decoded images pinned
- where: packages/renderer/src/retain/RetainedSurfaces.ts:211 (lookup)
- scenario: Draw a retained group containing a cached photo, then translate the group by whole pixels until its entire recorded rect lies outside the viewport. Keep submitting the group at that position. covers accepts the empty visible intersection, and lookup returns the old texture and sources. drawRetainedGroup marks the photo drawn every frame even though the composite cannot touch the canvas. imageBudget.ts therefore exempts the photo from eviction under pressure while it is offscreen.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts
- size: function
- cause: an empty visible intersection is replayed as a visible cached draw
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
