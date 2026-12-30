## Failure eviction ranks newly failed requests by completion order
- where: packages/renderer/src/images/failedImages.ts:31 (addFailure)
- scenario: With no renderer live, request 257 unavailable thumbnails and let their requests fail out of order. If the last-requested thumbnail fails first and the first-requested thumbnail fails last, the final failure can evict the last-requested one. The eviction loop walks insertion order, which reflects completion order for entries that have not been read again. It should spare the more recently requested thumbnail among eligible entries.
- evidence: read
- severity: low
- size: function
- cause: eviction order differs from recorded read order
- confidence: sure

## A failed substitute resize blocks a vector request the loader can still serve
- where: packages/renderer/src/images/vectorRaster.ts:146 (missedTarget)
- scenario: A custom SVG loader returns a 400×400 raster for an 800×800 request and rejects a direct 400×400 request. After the cached image shrinks to 100×100, drawing it at 800×800 redirects to 400×400. If that request fails, later draws stay at 100×100 because the substitute is marked failed. The original 800×800 request would still improve the held raster and is never tried again without an unrelated successful resize or an explicit retry.
- evidence: read
- severity: medium
- size: function
- cause: inferred substitute failure suppresses the original request
- confidence: sure

## Percent-encoded SVG extensions bypass vector decoding
- where: packages/renderer/src/images/imageLoader.ts:28 (isVectorImageSrc)
- scenario: Load an SVG through a URL such as /assets/logo%2Esvg on a server that decodes the path to /assets/logo.svg. The browser URL pathname retains %2E, so the extension check treats the source as raster. The window never re-rasterizes it on zoom, and the render worker routes it to its raster decoder instead of asking the page for a bitmap.
- evidence: read
- severity: low
- size: function
- cause: extension check uses the encoded URL pathname
- confidence: sure

## Exported clamped margins use base-level colors where the renderer uses mipmaps
- where: packages/renderer/src/images/clampedPieces.ts:14 (clampedSpans)
- scenario: Draw a 64×64 bitmap with alternating red and blue one-pixel columns into a 16×8 destination using source { x: -64, y: 0, width: 128, height: 64 }. The default renderer can use mipmaps because the source covers the whole bitmap and the draw minifies it. Its left margin clamps to a mip texel blending both colors. SVG and PDF export split that margin into a stretched half-texel at the base-level edge, yielding a red margin instead.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/image.ts, packages/svg/src/export/commandLeaves.ts, packages/pdf/src/images.ts
- size: design
- cause: split quads preserve base-level edge samples only
- confidence: sure

## Files read

packages/renderer/src/images/bitmapHolds.ts
packages/renderer/src/images/bitmapNames.ts
packages/renderer/src/images/bitmapOwners.ts
packages/renderer/src/images/clampedPieces.ts
packages/renderer/src/images/deferredCloses.ts
packages/renderer/src/images/failedImages.ts
packages/renderer/src/images/imageBudget.ts
packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/imageReady.ts
packages/renderer/src/images/imageTypes.ts
packages/renderer/src/images/openImage.ts
packages/renderer/src/images/vectorRaster.ts

<!-- done: 4 findings, files read: 14 -->
