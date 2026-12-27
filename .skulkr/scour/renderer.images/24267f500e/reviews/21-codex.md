## An oversized SVG answer can replace a raster closer to the requested size
- where: packages/renderer/src/images/vectorRaster.ts:93 (landVectorRaster)
- scenario: A custom loader initially returns a 100 × 100 raster for a square SVG. A 200 × 200 draw requests 200 × 200, and a loader that serves fixed resolution variants returns 1024 × 1024. The cache installs the 1024 raster because it is larger than the current one, even though the 100 raster is closer to the request. Subsequent draws at 200 cannot shrink back because that target has been marked as missed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: directional comparison substitutes for distance to requested scale
- confidence: sure

## Invalidating a ready image leaves a static canvas displaying it
- where: packages/renderer/src/images/imageCache.ts:331 (releaseImage)
- scenario: Render an image node using a local bitmapSrc on an otherwise idle SceneCanvas, then call releaseImage on that name while leaving the node in the scene. The name becomes idle and future lookups return undefined, but a plain image node has no pattern registry entry to invalidate, and there is no pending load to trigger notify. The SceneCanvas receives no redraw request and keeps showing the retired pixels until something else schedules a frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release notification tied solely to abandoning pending work
- confidence: sure

## A ready notification can supply a bitmap that is closed before a newly started load installs it
- where: packages/renderer/src/images/bitmapHolds.ts:54 (closeAfterLoads)
- scenario: A custom loader shares one decoded bitmap across aliases. While the first alias is landing, a ready subscriber releases that alias, which queues its bitmap against the first load, and then requests the second alias, whose loader returns the same bitmap. The first load's finally handler runs before the second alias installs its result. The queued close ignores the second load because it began after the drop, so the second alias becomes ready with a closed bitmap.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: deferred close's load cutoff excludes a load begun before the bitmap was actually closed
- confidence: sure

## Replacing an undrawn alias marks the new bitmap permanently visible on an idle canvas
- where: packages/renderer/src/images/imageCache.ts:244 (adoptBitmapSrc)
- scenario: A loader serves the same placeholder bitmap for several foreign bitmap names. A static renderer draws one of them. Adopt distinct final bitmaps for the other names while that renderer remains idle. Every adoption copies the shared placeholder's latest-frame record, although none of those names was drawn. Later budget passes treat all the undrawn replacements as on-screen and cannot evict them. Re-rasterizing an alias of a shared SVG bitmap has the same problem at line 185.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLImageCache.ts, packages/renderer/src/images/imageBudget.ts
- size: design
- cause: latest-frame tracking loses source identity when aliases share a bitmap
- confidence: sure

## The cache can return an SVG bitmap released during the same read
- where: packages/renderer/src/images/imageCache.ts:225 (getImageBitmap)
- scenario: A custom SVG loader invalidates the source with releaseImage as it handles a request at a new size, for example when discovering that the source was withdrawn. Its callback runs synchronously before yielding its promise. The release settles the pending re-raster and can close the old bitmap immediately. The outer getImageBitmap still reads that bitmap off the detached entry and returns a closed image instead of undefined.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cached entry reused after a synchronous loader callback can remove it
- confidence: sure

## Valid SVG data URLs with whitespace after the MIME type skip vector loading
- where: packages/renderer/src/images/imageLoader.ts:30 (isVectorImageSrc)
- scenario: Pass a valid URL such as `data:image/svg+xml ,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22100%22%20height%3D%22100%22%2F%3E`. The data URL parser trims the MIME type before parsing it. The cache requires the comma or semicolon immediately after `svg+xml`, so the image goes through the raster path and ignores the drawing size instead of re-rasterizing when zoomed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: MIME prefix check skips the data URL parser's trailing whitespace normalization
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
