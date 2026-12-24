## A failed font upload removes an existing registered texture from sweeping
- where: packages/renderer/src/cache/GLTextureCache.ts:65 (upload)
- scenario: Draw a registered texture whose ID is also used for a font atlas, then try to upload a replacement atlas whose pixels the device rejects. The write throws and the registered image remains cached, but its registry ownership was already deleted. Unregistering the image and rendering another frame leaves its GPU texture and source held until cache teardown. The failed replacement should preserve ownership of the existing image.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ownership removed before upload succeeds
- confidence: sure

## Mipmap generation failure strands a newly allocated image texture
- where: packages/renderer/src/cache/GLImageCache.ts:190 (upload)
- scenario: Render a bitmap in eager mipmap mode on WebGPU when mipmap setup throws after the base texture was created, for example on a device allocation failure. The cache never records the texture, so retrying allocates again and disposing the renderer cannot delete the failed upload. It should release the texture on failure.
- evidence: read
- severity: low
- fix:
- size: function
- cause: allocation tracked only after mipmap generation
- confidence: likely

## Mipmap generation failure strands a newly allocated color glyph page
- where: packages/renderer/src/cache/GLTextureCache.ts:207 (uploadRGBA)
- scenario: Allocate a color glyph page on WebGPU when mipmap setup throws after the page texture was created. The page is absent from the cache, so the next attempt allocates again and free cannot delete the first allocation. The failed upload should release its texture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: allocation tracked only after mipmap generation
- confidence: likely

## A failed image reload can poison every subsequent draw of a registered pattern
- where: packages/renderer/src/cache/GLTextureCache.ts:127 (rewrites)
- scenario: Register a loaded HTMLImageElement, render it as a pattern, then point the same element at an image URL that fails to load. A broken image can be complete with zero intrinsic dimensions. The cache sees changed pixels and attempts to replace the working GPU image with the broken element, which can throw during upload. Each subsequent draw retries. The cache should wait for a drawable replacement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: complete treated as successful decode
- confidence: sure

## The ramp atlas drops narrow color bands and blurs hard stops
- where: packages/renderer/src/cache/GradientRampAtlas.ts:56 (buildGradientRamp)
- scenario: On a 1,000-pixel linear gradient, put hard stops around a red band from 0.499 to 0.501. The nearest baked samples are 127/255 and 128/255, both outside the band, so the two-pixel red stripe disappears. A single hard stop at 0.5 instead gets interpolated across about four pixels. The analytic stop sampler preserves both features.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/gradient.ts, packages/renderer/src/shaders/gradFill.ts, packages/renderer/src/shaders/batchFill.ts
- size: design
- cause: fixed point samples with linear filtering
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

<!-- done: 5 findings, files read: 12 -->
