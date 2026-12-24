## The resolve contract omits that WebGL discards the multisampled source
- where: packages/renderer/src/gpu/types.ts:328 (GpuDevice.resolve)
- scenario: Clear and draw a multisampled target, end its pass, then resolve it into two single-sampled targets in succession. The shared contract says its contents are undefined until cleared and gives no restriction on a subsequent copy. WebGL invalidates the source color attachment after the first resolve and explicitly treats its contents as undefined. WebGPU resolves with storeOp 'store' and can still copy the original pixels. The shared contract should state that the source is consumed, or both backends should preserve it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts if preserving contents
- size: line
- cause: undocumented backend-specific invalidation
- confidence: sure

## The texture API accepts decoded-image uploads to WebGPU r8 textures
- where: packages/renderer/src/gpu/types.ts:302 (GpuDevice.createTexture)
- scenario: Create an r8 mask from a decoded canvas by passing the canvas and premultiply: false, or replace an r8 texture's pixels using the same source. The signatures accept these combinations. WebGPU passes the source to copyExternalImageToTexture with an r8unorm destination, a format that operation does not accept. Restrict decoded sources to supported formats or convert the source to packed red-channel bytes before uploading.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts if converting pixels
- size: design
- cause: source variant is independent of texture format
- confidence: sure

## The mipmap option documents an invalid state used by the texture cache
- where: packages/renderer/src/gpu/types.ts:22 (GpuSampling)
- scenario: GLTextureCache's mipmapped texture path creates an rgba8 texture with mipmap: true, then generates its mipmaps. Both backends initially expose only level zero, so this sequence works despite the warning that a texture without levels must not set the option. The contract should describe level-zero sampling before generation and after writes invalidate mip levels.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts
- size: line
- cause: sampling documentation predates level-zero fallback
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

<!-- done: 3 findings, files read: 10 -->
