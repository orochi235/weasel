## A failed mesh allocation strands buffers already created for the upload
- where: packages/renderer/src/cache/GLMeshCache.ts:190 (upload)
- scenario: WebGL loses its context between allocating a mesh's buffers and allocating its VAO, or VAO allocation otherwise returns null. createGeometry throws before the buffer handles reach any tracked resource set. On an allocation failure with a live context, even disposing the renderer cannot explicitly release those buffers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: partial allocation has no rollback
- confidence: sure

## Changing stroke alignment can reuse marker sites from the wrong curve flattening
- where: packages/renderer/src/cache/markerCommandCache.ts:109 (cachedMarkerHeads)
- scenario: Render a curved polygon with a built-in end arrow and a trim ending partway through a curve. Change the stroke from center to inner while reusing the Path and keeping width, trim, and flatten tolerance fixed. markerPolylines doubles the width used to flatten the aligned polygon, but the cache key keeps the same unscaled widest width. The arrow keeps the position and tangent computed from the centered stroke's coarser polyline instead of following the new trim endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattening alignment branch missing from key
- confidence: sure

## A gradient stop band can disappear completely from the GPU ramp
- where: packages/renderer/src/cache/GradientRampAtlas.ts:53 (buildGradientRamp)
- scenario: Fill a wide background with a black linear gradient using duplicate stops to make a white stripe from offset 0.500 to 0.501. The closest ramp samples are 127/255 and 128/255, both outside the stripe. Every uploaded texel is black and the stripe disappears even when it would span several device pixels. The stop sampler can represent both jumps and the intervening white interval.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed uniform sampling loses narrow stop intervals
- confidence: sure

## Reloading a registered image at the same URL leaves its old pixels on the GPU
- where: packages/renderer/src/cache/GLTextureCache.ts:121 (rewrites)
- scenario: Register a loaded HTMLImageElement displaying a same-size snapshot from a no-store endpoint. Set its src to the same URL to refresh the snapshot, wait for the new load, and render again with the same texture handle. The element, currentSrc and dimensions match the previous upload, so both replaces and ensure miss the update and the renderer keeps showing the previous snapshot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: upload signature omits successful reloads at the same URL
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

<!-- done: 4 findings, files read: 12 -->
