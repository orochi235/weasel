## Texture rewrite prediction disagrees with upload for glyph-page IDs
- where: packages/renderer/src/cache/GLTextureCache.ts:117 (replaces)
- scenario: Upload a glyph page, then ask whether a registered image with that ID replaces it. The method reports true because the page has no matching image source, but uploadRegistered refuses the write. A pattern batch can flush for a rewrite that will never happen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rewrite prediction bypasses the page guard
- confidence: sure

## Reloading a registered image from the same URL can leave the previous pixels on the GPU
- where: packages/renderer/src/cache/GLTextureCache.ts:121 (rewrites)
- scenario: Register a loaded HTMLImageElement displaying a server-generated PNG, then reload the same URL on that element with cache revalidation. When the server returns different pixels at the same dimensions, the element and currentSrc/size key still match the previous upload, so the renderer keeps sampling the old pixels after the new load completes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: URL and dimensions stand in for the loaded image revision
- confidence: sure

## Releasing a drawn source clears draw history only when the image cache owns a texture
- where: packages/renderer/src/cache/GLImageCache.ts:146 (release)
- scenario: Draw the same bitmap as a registered texture in two renderers, and also as a regular bitmap in one of them. Release the source before either renderer starts another frame. Both have the same latest-frame draw history, but only the renderer that uploaded a regular bitmap clears its record. drewInLatestFrame then answers differently based on texture ownership.
- evidence: read
- severity: low
- fix:
- size: line
- cause: draw history invalidation depends on an unrelated texture lookup
- confidence: sure

## A static font atlas and a dynamic glyph page can take each other's texture
- where: packages/renderer/src/cache/GLTextureCache.ts:32 (GLTextureCache)
- scenario: Register a static font atlas with the name weasel-dyn-sdf-page-0, draw it, then draw text that uses dynamic SDF page 0. PageSet.sync sees has(id) succeed and treats the static atlas as its existing page. The patch guard refuses the writes, sync still reports success, and dynamic glyphs sample the unrelated atlas. In reverse order, the static upload is refused and static glyphs sample the dynamic page.
- evidence: read
- severity: low
- fix: packages/font/src/dynamic/dynamicPages.ts
- size: design
- cause: image atlases and byte pages share an untyped texture namespace
- confidence: sure

## An undeclared custom marker can reuse geometry built from a different resolved dash
- where: packages/renderer/src/cache/markerCommandCache.ts:109 (cachedMarkerHeads)
- scenario: Register a marker without reads whose path uses ctx.stroke.dash[0] as its length. Reuse one draw command with a one-pixel stroke, dash [8, 4], and that marker while zooming uniformly from 1 to 1.01. The snapped width and the marker key can stay the same while resolveStrokeLengths rescales the dash using the exact zoom. The identity fallback returns the old shape although the marker receives a different resolved dash when built fresh.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source identity omits view-dependent resolved fields
- confidence: sure

## Marker flattening ignores the ribbon metric when deciding whether to double the width
- where: packages/renderer/src/cache/markerCommandCache.ts:112 (cachedMarkerHeads)
- scenario: Draw an inner screen-pixel stroke on a rounded rectangle with a mid marker under a shear. The renderer tests ribbonAligns with the metric and builds a double-width centered ribbon to cut to the fill. The cache tests without the metric and markerPolylines does the same, so markers can be placed on a curve flattened at a different tolerance from the ribbon they follow.
- evidence: read
- severity: low
- fix: packages/stroke/src/markerHeads.ts
- size: function
- cause: world-space alignment test used for a metric-space ribbon
- confidence: sure

## A gradient stripe narrower than the ramp's sample spacing can disappear
- where: packages/renderer/src/cache/GradientRampAtlas.ts:51 (buildGradientRamp)
- scenario: On a 4000-pixel linear-gradient rectangle, use duplicate stops to make a red band from 0.499 to 0.501 with black on both sides. The band should cover eight pixels. The adjacent ramp positions are 127/255 and 128/255, both outside the band, so every baked texel is black and neither the draw nor zooming in reveals the band.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed uniform sampling discards stop intervals between texel centers
- confidence: sure

## Files read

packages/renderer/src/cache/GLImageCache.ts
packages/renderer/src/cache/GLMeshCache.ts
packages/renderer/src/cache/GLTextureCache.ts
packages/renderer/src/cache/GradientRampAtlas.ts
packages/renderer/src/cache/cache.ts
packages/renderer/src/cache/markerCommandCache.ts
packages/renderer/src/cache/outlineGeneration.ts
packages/renderer/src/cache/outlineMeshCache.ts
packages/renderer/src/cache/outlineStrokeMeshCache.ts
packages/renderer/src/cache/strokeMeshCache.ts
packages/renderer/src/cache/uploadPremultiplied.ts
packages/renderer/src/cache/whiteTexture.ts

<!-- done: 7 findings, files read: 12 -->
