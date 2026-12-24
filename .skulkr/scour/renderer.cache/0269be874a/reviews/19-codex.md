## Refilling a disposed image cache revives draw records from before disposal
- where: packages/renderer/src/cache/GLImageCache.ts:170 (abandon)
- scenario: Draw bitmap A, dispose the cache, then upload bitmap B using the documented refill behavior before another beginFrame. Upload rejoins the global live set, and imageSourceInLatestFrame(A) returns true again even though the refilled cache only drew B. This can spare A from image-budget eviction. Explicit transfer to a replacement cache needs to preserve the record, while reusing a disposed cache needs a fresh record.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reuse rejoins live queries with the previous draw record
- confidence: sure

## A failed eager mipmap build strands the newly created image texture
- where: packages/renderer/src/cache/GLImageCache.ts:190 (upload)
- scenario: In mipmap mode, a GpuDevice creates the texture for a bitmap and then throws during mipmap generation. The cache has not recorded the handle in textures, so even dispose cannot delete it. A retry allocates another texture. An upload that fails after allocation should release the texture it created.
- evidence: read
- severity: low
- fix:
- size: function
- cause: allocation precedes fallible mipmap build without rollback
- confidence: likely

## A failed initial mipmap build strands a color glyph page texture
- where: packages/renderer/src/cache/GLTextureCache.ts:207 (uploadRGBA)
- scenario: A GpuDevice successfully allocates the first RGBA page for color glyphs but throws building its mipmaps. The handle never reaches keepPage, so free cannot reclaim it, and another page sync can allocate a second texture. The failed creation should release the first handle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: allocation precedes fallible mipmap build without rollback
- confidence: likely

## A failed image reload is treated as a source with new pixels
- where: packages/renderer/src/cache/GLTextureCache.ts:127 (rewrites)
- scenario: Register a loaded HTMLImageElement, draw it, then change its src to a URL that returns 404. The element becomes complete with naturalWidth and naturalHeight of zero. The changed pixel signature causes every draw to try uploading the failed element, even though there are no decoded pixels to replace the cached texture. The renderer should preserve the last successful upload or skip the image until a usable source loads.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: complete conflates a successful image load with a failed one
- confidence: sure

## Retained compositing makes visible bitmaps eligible for image-budget eviction
- where: packages/renderer/src/cache/GLImageCache.ts:125 (drewInLatestFrame)
- scenario: Draw an image from the image cache inside an unchanged retained group, then render that group again from its retained surface. beginFrame advances the draw record, but drawRetainedGroup binds only the surface texture, so the bitmap is no longer reported as visible. After an intervening budget pass ages out its last read, another image load can evict and close it. The retained surface then fails its closed-bitmap check and the visible image needs decoding again. The frame accounting should include image sources used by retained surfaces.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/retain/RetainedSurfaces.ts
- size: design
- cause: visibility follows bitmap texture binds and misses retained reuse
- confidence: sure

## The gradient ramp turns a hard stop into a visible blend
- where: packages/renderer/src/cache/GradientRampAtlas.ts:51 (buildGradientRamp)
- scenario: Draw a 2040 px linear gradient with red stops at 0 and 0.5 and blue stops at 0.5 and 1. The red and blue texel centers on either side of 0.5 are eight screen pixels apart. Linear atlas sampling blends purple between them, including at 0.5 where sampleResolvedStops gives blue. Coincident stops should create the same hard edge in the canvas that the paint sampler and preview preserve.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/gradFill.ts, packages/renderer/src/shaders/batchFill.ts, packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts, packages/renderer/src/gpu/webgpu/wgsl/batchFill.ts
- size: design
- cause: uniform sampling and linear filtering span discontinuities
- confidence: sure

## A failed row write can leave two gradients sharing the last atlas row
- where: packages/renderer/src/cache/GradientRampAtlas.ts:117 (upload)
- scenario: With all 1024 rows occupied and row 0 least recently used, claimRow evicts row 0. If the device throws writing the replacement row, rowByKey now contains 1023 entries and row 1023 is still assigned. The next miss uses the map size as the spare index, overwrites row 1023, and leaves both keys pointing there. Retrying after a failed write should preserve each unaffected row's mapping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eviction is committed before a successful write and free rows are inferred from count
- confidence: likely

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
