## Replacing the image loader changes how already loaded SVGs rasterize
- where: packages/renderer/src/images/imageCache.ts:173 (loadInitial)
- scenario: A worker loads an SVG through its custom SVG loader, then installs another loader for subsequent images. Zooming the loaded SVG calls the new loader for its larger raster. If the worker restored the default loader, that request fails because the worker has no Image element, and that scale is marked failed.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: deferred rasterizer reads the mutable global loader
- confidence: sure

## A transient SVG resize failure disables that raster size for the life of the cache entry
- where: packages/renderer/src/images/imageCache.ts:246 (maybeReraster)
- scenario: A worker's custom SVG loader fails a larger raster request during a temporary fetch failure. After the network recovers, drawing at the same zoom keeps the smaller raster indefinitely. Calling retryImage also leaves it unchanged because the entry remains ready.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/vectorRaster.ts
- size: design
- cause: permanent failed-scale suppression with no retry path
- confidence: sure

## A thumbnail grid can repeatedly evict the sharp raster its preview needs
- where: packages/renderer/src/images/vectorRaster.ts:69 (rasterTarget)
- scenario: Draw 120 thumbnails of one SVG followed by a preview at four times their raster scale every frame. After a shrink and regrow establish a floor, the next 120 thumbnail reads clear it before the preview is read. The preview cannot stop the pending shrink, and a subsequent preview read grows the bitmap again. A static layout repeatedly rasterizes and swaps textures.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts, packages/renderer/src/images/vectorRaster.ts
- size: design
- cause: read count treats many instances in a frame as elapsed demand
- confidence: sure

## Overlapping mesh patches lose the lower color on coincident outline texels
- where: packages/renderer/src/meshPaint/bake.ts:166 (composite)
- scenario: Bake two square patches covering the same box, an opaque blue patch followed by a half-transparent red patch. Interior texels correctly blend red over blue, but the outer row and column lose the underlying blue and become translucent red. Both patches cover the same side of each edge, so their coincident outlines should composite like the interior.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: design
- cause: boundary claims do not distinguish adjacent edges from overlapping patches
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
<!-- done: 4 findings, files read: 10 -->
