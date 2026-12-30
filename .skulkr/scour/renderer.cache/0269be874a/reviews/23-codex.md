## A failed texture upload changes which owner can sweep the existing texture
- where: packages/renderer/src/cache/GLTextureCache.ts:66 (upload), packages/renderer/src/cache/GLTextureCache.ts:116 (uploadRegistered)
- scenario: A registered image is already uploaded and a font atlas under the same id attempts to replace it with an oversized image. The GPU write throws and preserves the existing pixels, but upload has already removed the id from the registered set. Unregistering the original image then leaves its GPU texture and source retained until renderer disposal. In the reverse direction, a failed registered write marks the surviving font atlas as registry-owned, so unregistering the failed replacement can sweep the atlas.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership is committed before the write
- confidence: sure

## A registered fallback draw reports the replacement source instead of the source it displays
- where: packages/renderer/src/cache/GLTextureCache.ts:121 (uploadRegistered)
- scenario: Draw a registry id backed by a bitmap, then replace the registry entry under that id with an HTML image that is still loading. The cache draws the previous bitmap's pixels but tells ContextResources to mark the loading element as drawn. The image budget can then treat the displayed bitmap as absent from the latest frame, even though the draw-accounting callback exists to spare the displayed source.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/retain/RetainedSources.ts
- size: function
- cause: draw accounting uses the requested source instead of the cached source
- confidence: sure

## The gradient atlas blurs hard stops and can erase a narrow color band
- where: packages/renderer/src/cache/GradientRampAtlas.ts:50 (buildGradientRamp)
- scenario: Put red and blue stops at the same offset of 0.5 on a 1,000-pixel linear gradient. No baked texel lands on the edge and the atlas's linear filtering spreads the discontinuity over roughly four screen pixels. A narrow stripe defined by two such edges between adjacent sample positions can disappear altogether, even when the gradient is drawn large enough for the stripe to span multiple screen pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/batch.ts, packages/renderer/src/shaders/batchFill.ts, packages/renderer/src/shaders/gradFill.ts, packages/renderer/src/gpu/webgpu/wgsl/batchFill.ts, packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts
- size: design
- cause: uniform finite sampling and filtering across stop boundaries
- confidence: sure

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

<!-- done: 3 findings, files read: 13 -->
