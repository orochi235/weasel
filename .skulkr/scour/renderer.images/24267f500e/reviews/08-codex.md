## Replacing a custom image loader strands SVGs that already loaded through it
- where: packages/renderer/src/images/imageCache.ts:173 (loadInitial)
- scenario: A worker installs a loader that rasterizes SVGs and loads a logo. It restores the default loader before the user zooms in. The next raster request for the existing logo goes to the window-only default loader, fails, and permanently blacklists that scale for the cached logo, even if the worker reinstalls its loader. The loaded vector should retain its rasterizer across loader changes.
- evidence: read
- severity: medium
- size: line
- cause: existing rasterizer looks up the mutable global loader
- confidence: sure

## SVG re-rasterization can exceed the per-bitmap pixel ceiling
- where: packages/renderer/src/images/imageCache.ts:223 (maybeReraster)
- scenario: On a renderer with an 8192 texture-side limit, zoom a 4000 × 3000 SVG past its natural resolution. The pixel cap yields a target near 4729.65 × 3547.24, then independent rounding requests 4730 × 3547, or 16,777,310 pixels against the 16,777,216 ceiling. The later raster should honor the same hard ceiling as the initial raster.
- evidence: read
- severity: low
- size: line
- cause: rounding after applying the area cap
- confidence: sure

## A worker can treat a capped SVG raster as larger than it is
- where: packages/renderer/src/images/imageCache.ts:237 (maybeReraster)
- scenario: A worker uses the repository's page-backed loader. Its page returns a smaller SVG raster when the page's texture limit is below the worker's. The cache records the requested scale as delivered, so reads at the same zoom never ask again even if the page's limiting renderer later goes away. Scale should reflect the delivered dimensions, with separate tracking to avoid immediately retrying an unmet request.
- evidence: read
- severity: medium
- size: design
- cause: requested scale stored as actual scale
- confidence: sure

## A shared SVG alternates between blurry and sharp in a thumbnail-heavy frame
- where: packages/renderer/src/images/vectorRaster.ts:69 (rasterTarget)
- scenario: A view draws one SVG in 120 thumbnails followed by a large preview of the same source, with the preview's target scale at least four times the thumbnails' target. After a shrink and regrow establishes the large raster's floor, the thumbnails clear that floor in one frame and initiate another shrink before the preview renews it. The preview read cannot cancel the pending shrink, so the static view repeatedly rasterizes at both sizes and temporarily softens the preview.
- evidence: read
- severity: medium
- size: design
- cause: per-source read count used as a proxy for elapsed time
- confidence: sure

## A mesh seam erases the backdrop under translucent neighboring patches
- where: packages/renderer/src/meshPaint/bake.ts:166 (composite)
- scenario: Bake an opaque blue rectangle under two adjacent 50%-alpha red rectangles that cover it, at size 33 with their seam centered on texel column 16. The first red outline composites over blue, then the second outline's replacement discards both contributions. The seam ends up half-alpha red while its neighbors are opaque red-over-blue. Deduplicating the outlines should preserve the blue beneath them.
- evidence: read
- severity: medium
- size: design
- cause: seam replacement discards the accumulated backdrop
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

<!-- done: 5 findings, files read: 10 -->
