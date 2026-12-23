## Swapping the image loader can leave existing SVGs permanently blurry
- where: packages/renderer/src/images/imageCache.ts:173 (loadInitial)
- scenario: Install a custom loader for a vector URL that only it can serve, load the SVG, then restore the default loader. Zooming in on the existing image asks the default loader for the larger bitmap instead of using the loader that created the entry. If that request fails, reinstalling the custom loader still leaves that scale blacklisted until the image is released.
- evidence: read
- severity: medium
- size: function
- cause: vector callback dereferences the mutable global loader on each resize
- confidence: sure

## Vector reraster rounding can exceed the decoded pixel ceiling
- where: packages/renderer/src/images/imageCache.ts:223 (maybeReraster)
- scenario: Draw a 1000 × 2500 SVG at 2800 × 7000 device pixels with an 8192 texture side limit. The area cap gives dimensions of about 2590.54 × 6476.34, which round to 2591 × 6476. That exceeds the 16,777,216-pixel ceiling. The initial raster floors capped dimensions and stays within the ceiling.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageLoader.ts
- size: function
- cause: dimensions rounded separately after continuous area clamping
- confidence: sure

## A busy thumbnail gallery can keep resizing the SVG shown in its detail view
- where: packages/renderer/src/images/vectorRaster.ts:69 (rasterTarget)
- scenario: Draw 120 thumbnails of the same SVG at 32px before drawing its 512px detail view each frame. Once a shrink and regrowth have established the large size as the floor, the 120th small read clears that floor before the large draw can renew it. The pending shrink blocks the large draw from requesting its size, then a later draw starts a grow. Load notifications can keep repeating the cycle while the scene is static.
- evidence: read
- severity: medium
- size: design
- cause: floor expiry counts individual draws as evidence of consumer inactivity
- confidence: sure

## Exported line-painted screen markers can distort rounded corners differently from the renderer
- where: packages/renderer/src/markerCommands.ts:131 (placedDraw)
- scenario: Register a marker with a rounded polygon head, use the line paint and a pixel-sized marker, then place it under a nonuniform group scale. The renderer draws the rounded head through the inverse screen metric. The placed draw commands used by PDF export instead transform the polygon with the default transformPath behavior, replacing each corner radius with one scaled by the mean scale, then rebuilding the curve. The placed curve no longer matches the rendered curve.
- evidence: read
- severity: low
- size: line
- cause: geometric marker placement transforms editable corner radii without expanding them
- confidence: sure

## Coincident mesh outlines punch transparency into overlapping patches
- where: packages/renderer/src/meshPaint/bake.ts:166 (composite)
- scenario: Bake an opaque blue square followed by a translucent red square with identical coordinates, as in the overlap test. Interior texels blend to opaque purple, but the outermost rows and columns are claimed as outlines by both patches and are replaced with translucent red. The shared-edge suppression also applies to fully overlapping patches, even though their common outline borders overlapping interiors.
- evidence: read
- severity: medium
- size: design
- cause: outline flags do not distinguish adjacency from overlap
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
