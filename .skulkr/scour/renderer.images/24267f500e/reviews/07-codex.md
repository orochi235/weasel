## Switching image loaders changes the rasterizer for SVGs already cached
- where: packages/renderer/src/images/imageCache.ts:173 (loadInitial)
- scenario: Install a worker SVG loader, load an SVG at its initial size, then restore the default loader and zoom in. The cached SVG calls the default loader on the next size request and fails because the worker has no Image constructor. The existing entry should continue rasterizing through the loader that decoded it, as promised by setImageLoader.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: cached rasterizer reads mutable global loader
- confidence: sure

## A busy thumbnail view repeatedly shrinks an SVG still needed at full size
- where: packages/renderer/src/images/vectorRaster.ts:69 (rasterTarget)
- scenario: Draw the same SVG once at 512×512 and 120 times at 64×64 in each frame. The small reads clear the protection set after a previous regrowth and start a shrink in the same frame as the large read. Subsequent frames request growth and then repeat the cycle, allocating bitmaps and briefly drawing the large copy from the thumbnail raster. The active full-size read should keep the large raster.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: per-read expiration treats same-frame consumers as elapsed time
- confidence: sure

## Releasing image patterns leaves their source strings in the readiness index
- where: packages/renderer/src/images/imageCache.ts:350 (releaseImage)
- scenario: In a long-lived editor, draw image patterns from successive imported data URLs, let them finish loading, then release them in a batch. The registry entries and bitmaps go away, but the pattern resolver's seen set still holds the full URL strings until an unrelated image readiness event. Explicit release should retire that bookkeeping even if no more loads occur.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/resolveImage.ts
- size: function
- cause: release unregisters the texture without retiring the readiness index entry
- confidence: sure

## An SVG already rasterized at its cap can be rasterized again at the same dimensions
- where: packages/renderer/src/images/vectorRaster.ts:31 (createVectorRaster)
- scenario: A 9000×1001 SVG on a renderer with an 8192 texture-side limit initially decodes to 8192×911. When drawn at its natural size, the capped target is 8192/9000, which exceeds the recorded scale of 911/1001 because the initial dimensions were floored. The cache starts a second 8192×911 raster despite having those dimensions already.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageCache.ts, packages/renderer/src/images/imageLoader.ts
- size: function
- cause: compares a continuous target to a scale reconstructed from rounded dimensions
- confidence: sure

## Invalid mesh colors still reserve the skipped patch's area in the bake
- where: packages/renderer/src/meshPaint/bake.ts:85 (bakeMesh)
- scenario: A mesh has one valid patch covering x=0 through 1 and a second patch covering x=1 through 10 with a mistyped CSS color. The second patch is skipped, but the valid patch is rasterized into a tenth of the bitmap width and can lose detail. The skipped patch should leave the same bake bounds and texel density as omitting it.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/meshPaint.ts
- size: function
- cause: bake bounds include patches dropped during color parsing
- confidence: sure

## Coincident outlines punch holes in overlapping mesh patches
- where: packages/renderer/src/meshPaint/bake.ts:166 (composite)
- scenario: Place a translucent patch over an opaque patch with the same rectangle, as in a layered mesh. Interior texels stay opaque under source-over, but on all four outer rows and columns the translucent patch replaces the opaque one. The outline exception should apply to an adjoining seam, while the overlapping outline should composite with the patch underneath.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: outline flags cannot distinguish overlapping patches from adjacent patches
- confidence: sure

## Files read

packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/vectorRaster.ts
packages/renderer/src/index.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 6 findings, files read: 10 -->
