## The resolve contract leaves callers reusing discarded multisample color
- where: packages/renderer/src/gpu/types.ts:328 (GpuDevice.resolve)
- scenario: Clear and draw a multisampled target once, then resolve its color into two distinct single-sampled targets outside the pass. The contract permits the second copy without another draw. WebGPU stores the multisample attachment, but WebGL's glTargets.resolve invalidates COLOR_ATTACHMENT0 at the end of the first resolve, so the second destination can receive undefined pixels on a backend that honors invalidation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: resolve discards its source without exposing that lifetime limit
- confidence: sure

## Uniform range validation throws for names the program promises to ignore
- where: packages/renderer/src/gpu/types.ts:174 (GpuProgram)
- scenario: A caller shares uniform setters across shader variants and sends a three-number vec4 to a name absent from one variant. Both GlProgram.set and WgpuProgram.set run uniformWriteLength before checking the name, so the inactive uniform raises RangeError even though GpuProgram promises that undeclared names are ignored. Other setters ignore the missing name.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: range validation precedes uniform lookup
- confidence: sure

## A WebGL target can report fewer samples than it allocated
- where: packages/renderer/src/gpu/types.ts:87 (GpuTargetDesc.samples)
- scenario: Request a two-sample RGBA8 target on a WebGL implementation that supports four samples for RGBA8 and rounds the allocation up. GpuTargetDesc directs the caller to read back target.samples to learn the actual count, but glTargets.createTarget returns the requested two and uses it for the memory charge. The retained-surface budget can therefore undercount multisample storage.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: allocation request reused as the reported sample count
- confidence: sure

## The sampling contract forbids the renderer's own mipmap setup sequence
- where: packages/renderer/src/gpu/types.ts:21 (GpuSampling.mipmap)
- scenario: GLTextureCache.uploadRGBA creates a color glyph page with mipmap enabled and then calls generateMipmaps. Both backends initially allocate a single level and keep sampling level zero through that interval. The shared contract says a texture without levels must not set mipmap, making the renderer's own initialization sequence a contract violation and obscuring how consumers can declare mipmap sampling at creation.
- evidence: read
- severity: low
- size: line
- cause: the mipmap option conflates sampling intent with level availability
- confidence: sure

## A failed packed image upload can change the texture's recorded dimensions
- where: packages/renderer/src/gpu/textureWrite.ts:8 (checkTextureWrite)
- scenario: Replace a 16×16 RGBA8 texture with a 32×32 packed image using a byte view that still covers only the original 16×16 allocation. Patch writes would reject the short view, but the whole-image path bypasses the shared check. WebGL rejects texImage2D and keeps the existing 16×16 image, then writeTexture records 32×32 anyway. A subsequent 1×1 patch at (20, 20) passes the JavaScript bounds check and is dropped by GL. The short replacement should fail before texture state changes.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts, packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: upload size validation is confined to subtexture writes
- confidence: sure

## Files read

packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/resolveTarget.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/textureSize.ts
packages/renderer/src/gpu/textureWrite.ts
packages/renderer/src/gpu/types.ts
packages/renderer/src/gpu/uniformTypes.ts
packages/renderer/src/gpu/vertexLayout.ts

<!-- done: 5 findings, files read: 10 -->
