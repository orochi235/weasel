## A replaced font atlas stays allocated when its old renderer stops drawing that face
- where: packages/renderer/src/cache/GLTextureCache.ts:66 (upload)
- scenario: Draw a registered font variant, change the document to another face, then replace the old variant with registerFont's replace option. The font registry closes the old bitmap. The renderer still owns its obsolete GPU copy because the font path only replaces it on a later upload of that variant and the frame sweep only visits registered image ids. The obsolete copy should be reclaimed even if that face is never drawn again.
- evidence: read
- severity: low
- fix: packages/font/src/registerFont.ts, packages/renderer/src/contextResources.ts
- size: design
- cause: replaced font atlases are retired only by another draw
- confidence: sure

## A registered image that broke after loading is still sent to the GPU on a cache miss
- where: packages/renderer/src/cache/GLTextureCache.ts:88 (ensure)
- scenario: Register a fully loaded HTMLImageElement, then set its src to a URL that fails. An existing renderer keeps its uploaded pixels as intended. A renderer that first draws the same handle after the error, or rebuilds its cache after context loss, sends the broken element to createTexture because failedImage is checked only on hits. The upload can fail during render and has no drawable pixels. A renderer with no previous upload should skip the unavailable image and allow a later successful load to supply it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/draw/patternBatch.ts, packages/renderer/src/draw/paintBind.ts, packages/renderer/src/draw/customShader.ts
- size: design
- cause: invalid image handling covers rewrites only
- confidence: sure

## Gradient hard stops become visible bands when the gradient is enlarged
- where: packages/renderer/src/cache/GradientRampAtlas.ts:54 (buildGradientRamp)
- scenario: Draw a 1,000-device-pixel linear gradient with two stops at 50%, one red and the next blue. The red and blue samples on either side of 50% are about four pixels apart and the atlas's linear filter blends between them. Equal-offset stops specify an instantaneous transition, so there should be no four-pixel band of intermediate colors. A narrow stripe between two such breaks can vanish entirely when it falls between texels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/gradFill.ts, packages/renderer/src/shaders/batchFill.ts, packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts, packages/renderer/src/gpu/webgpu/wgsl/batchFill.ts
- size: design
- cause: uniformly sampled ramp has no representation for discontinuities
- confidence: sure

## An unsuccessful first mesh upload promotes the retry to a persistent upload
- where: packages/renderer/src/cache/GLMeshCache.ts:122 (uploadRecurring)
- scenario: A new mesh's first upload fails when WebGL cannot allocate its vertex array. After allocation recovers, the renderer retries the same command. The mesh has already been added to seen, so the retry takes the persistent path even though this is the first successful use. If the mesh only draws in this frame, its buffers then wait on collection instead of being freed with the transients.
- evidence: read
- severity: low
- size: line
- cause: first sighting committed before successful allocation
- confidence: sure

## Marker placement reuses a coarser curve after per-vertex widths are enabled
- where: packages/renderer/src/cache/markerCommandCache.ts:112 (cachedMarkerHeads)
- scenario: Draw a curved path with a screen-pixel stroke under a nonuniform scale and an end arrow at a fractional trim. Then add per-vertex widths at or below the resolved base width, leaving the path, transform and trim unchanged. widestStrokeWidth is unchanged because it includes the base width. The metric branch of strokeFlattening nevertheless uses a different edge offset when the widths array is nonempty. The cache hits and keeps the previous polyline and placements, so the arrow can sit at a different point or angle than a fresh draw of the same stroke.
- evidence: read
- severity: medium
- size: line
- cause: marker key omits the width-array presence used by metric flattening
- confidence: sure

## A reused retained surface can keep a small SVG raster pinned at a large size
- where: packages/renderer/src/cache/GLImageCache.ts:207 (noteDrawn)
- scenario: Two views share an SVG bitmap that acquired a high raster floor after shrinking and growing. A small view reuses a retained surface containing the image and stops repainting. RetainedSources preserves the source but discards the measured size, so the reuse calls noteDrawn with an unbounded size. As a second small view continues rendering, framesBegunSince treats the idle view as drawing large enough to need the floor and keeps returning its old frame count. Both views can remain small indefinitely while the oversized raster stays resident.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/RetainedSources.ts, packages/renderer/src/draw/retained.ts, packages/renderer/src/draw/uploadTexture.ts
- size: design
- cause: retained draw tracking loses image sizes
- confidence: likely

## Files read

packages/renderer/src/cache/GLImageCache.ts
packages/renderer/src/cache/GLMeshCache.ts
packages/renderer/src/cache/GLTextureCache.ts
packages/renderer/src/cache/GradientRampAtlas.ts
packages/renderer/src/cache/cache.ts
packages/renderer/src/cache/createMippedTexture.ts
packages/renderer/src/cache/markerCommandCache.ts
packages/renderer/src/cache/outlineGeneration.ts
packages/renderer/src/cache/outlineMeshCache.ts
packages/renderer/src/cache/outlineStrokeMeshCache.ts
packages/renderer/src/cache/strokeMeshCache.ts
packages/renderer/src/cache/uploadPremultiplied.ts
packages/renderer/src/cache/whiteTexture.ts

<!-- done: 6 findings, files read: 13 -->
