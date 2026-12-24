## Reusing a disposed image cache can revive draw history
- where: packages/renderer/src/cache/GLImageCache.ts:170 (abandon)
- scenario: An image was drawn in the current frame. Dispose the cache, then refill it with a different image before another beginFrame, as the refill contract permits. The first image reports as drawn again through imageSourceInLatestFrame even though the refilled cache has never drawn it. A refill should start with fresh history, while explicit cache replacement can inherit the prior renderer's history.
- evidence: read
- severity: low
- size: function
- cause: draw records survive disposal and are exposed again on refill
- confidence: sure

## A registered image's failed reload is treated as a fresh texture upload
- where: packages/renderer/src/cache/GLTextureCache.ts:127 (rewrites)
- scenario: Register a loaded HTMLImageElement as a pattern, render it, then point the same element at a missing image. Once that request fails, complete is true and the natural dimensions are zero. The cache reports a replacement and sends the broken element to the GPU on the next draw. A failed reload should leave the previous valid upload usable until a decoded replacement exists. On WebGPU the replacement path instead attempts to create a zero-sized texture and copy an undecodable external image.
- evidence: read
- severity: medium
- size: line
- cause: complete conflates successful decode with terminal image failure
- confidence: sure

## A narrow gradient band can disappear at every zoom
- where: packages/renderer/src/cache/GradientRampAtlas.ts:51 (buildGradientRamp)
- scenario: Put a red band between hard stops at 0.499 and 0.501 on a 1,000-pixel black gradient. The expected two-pixel red stripe falls between samples 127 and 128 of the 256-texel ramp. Both samples are black, so the stripe vanishes even after zooming in. The same filtering also softens an isolated hard stop.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/batch.ts, packages/renderer/src/draw/paintBind.ts, packages/renderer/src/shaders, packages/renderer/src/gpu/webgpu/wgsl
- size: design
- cause: fixed point samples discard stop intervals and discontinuities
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

<!-- done: 3 findings, files read: 12 -->
