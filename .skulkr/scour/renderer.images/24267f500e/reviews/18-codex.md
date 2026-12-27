## Abandoning a load can close a bitmap its loader is about to return to the cache
- where: packages/renderer/src/images/imageCache.ts:346 (forget)
- scenario: A custom loader shares one decoded bitmap between URLs. Start loading B while A holds that bitmap, release B and then A, and request B again while its memoized decode is still pending. Releasing B settles its ticket before the loader has answered, so releasing A closes the shared bitmap. The replacement B request can then install that now-closed bitmap as ready.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/bitmapHolds.ts
- size: design
- cause: abandonment ends bitmap protection before the loader returns
- confidence: sure

## A rejected SVG raster lets another failed size retry without a replacement
- where: packages/renderer/src/images/vectorRaster.ts:85 (landVectorRaster)
- scenario: Two views draw the same 100×100 SVG at 200×200 and 400×400. The loader rejects 200×200 and can supply only the existing 100×100 raster in response to 400×400. The 400×400 completion clears the failure for 200×200 even though it leaves the current raster unchanged. On the next repaint, 200×200 is tried and fails again. The failed size should stay suppressed until a raster actually lands or the caller requests a retry.
- evidence: read
- severity: low
- size: line
- cause: failure state cleared before accepting the replacement
- confidence: sure

## A scene with more than 256 broken images can reload forever
- where: packages/renderer/src/images/imageCache.ts:159 (startLoad)
- scenario: Open a contact sheet with 257 distinct missing image URLs. Each failure triggers a redraw through the normal canvas subscription. When the latest failure pushes the error set over 256, one failed URL becomes idle again. The redraw restarts it, and its next failure evicts another error, keeping requests and redraws going while the scene sits still.
- evidence: read
- severity: medium
- size: design
- cause: error eviction immediately makes a visible source eligible to load
- confidence: sure

## Replacing one alias inherits the draw protection of another alias
- where: packages/renderer/src/images/imageCache.ts:185 (maybeReraster), packages/renderer/src/images/imageCache.ts:244 (adoptBitmapSrc)
- scenario: A custom loader supplies one shared placeholder bitmap for several sources. A stationary renderer draws one source. When an offscreen source receives its own raster, the cache copies the placeholder's latest-frame marker to the new raster. That raster remains protected from subsequent budget passes for as long as the stationary renderer keeps its frame, even though the renderer never drew that source. The same happens for each offscreen replacement of the shared placeholder.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLImageCache.ts, packages/renderer/src/images/imageBudget.ts
- size: design
- cause: replacement inherits draw history keyed only by shared bitmap identity
- confidence: sure

## An oversized SVG loader answer can replace a drawable raster
- where: packages/renderer/src/images/vectorRaster.ts:93 (landVectorRaster)
- scenario: A custom loader has a 256×256 preview and an 8192×8192 pre-rendered master, and answers a request for a 512×512 raster with the master. On a renderer whose maximum side is 4096, the cache accepts the master as an improvement and drops the drawable preview. The same 512×512 draw will keep getting the unusable master because the cache has marked that target as missed.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/openImage.ts
- size: function
- cause: the cap limits requests without validating the returned raster
- confidence: sure

## Releasing a loaded alias can leave a runtime bitmap name ready with no pixels
- where: packages/renderer/src/images/bitmapHolds.ts:77 (closeDropped)
- scenario: A caller makes a bitmap from a canvas, names it with `bitmapSrc` for an image node, and supplies the same bitmap for another source through `setImageLoader`. The caller keeps a strong reference. Releasing the loaded source closes the bitmap, while the runtime name still resolves and reports ready with a zero-sized bitmap. The two ownership APIs allow this combination, but the runtime name promises to remain drawable while its maker keeps the bitmap alive.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/bitmapNames.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: runtime names and loader ownership track the same bitmap independently
- confidence: sure

## Files read

packages/renderer/src/images/bitmapHolds.ts
packages/renderer/src/images/bitmapNames.ts
packages/renderer/src/images/deferredCloses.ts
packages/renderer/src/images/imageBudget.ts
packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/imageTypes.ts
packages/renderer/src/images/openImage.ts
packages/renderer/src/images/vectorRaster.ts

<!-- done: 6 findings, files read: 10 -->
