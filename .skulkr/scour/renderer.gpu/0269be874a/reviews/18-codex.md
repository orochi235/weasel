## WebGL rejects packed texture views that WebGPU uploads as bytes
- where: packages/renderer/src/gpu/types.ts:306 (GpuDevice.writeSubTexture)
- scenario: Patch one RGBA texel with a four-byte DataView into a decoded pixel packet or a one-element Uint32Array from a packed pixel producer. checkTextureWrite accepts the byte length. WebGPU reinterprets the slice as Uint8Array, but WebGL forwards the original view to an UNSIGNED_BYTE upload and rejects it. GpuTextureData's packed whole-image path has the same discrepancy.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: WebGL forwards the original view class to a typed texel upload
- confidence: sure

## R8 texture creation accepts an image source that WebGPU cannot copy
- where: packages/renderer/src/gpu/types.ts:301 (GpuDevice.createTexture)
- scenario: Create an r8 mask texture from a canvas using the image-source variant. WebGPU selects r8unorm and calls copyExternalImageToTexture, which does not support that destination format. The API accepts the combination and returns a handle without the mask pixels. An image write to an existing r8 texture takes the same path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: design
- cause: image-source uploads have no format constraint
- confidence: sure

## WebGPU settle can return before it knows whether a shader compiled
- where: packages/renderer/src/gpu/types.ts:205 (GpuProgram.settle)
- scenario: Create a custom WGSL program with valid entry-point declarations and a fragment return-type mismatch, then immediately call settle to validate it before adopting it. WgpuProgram.settle checks only the failure already recorded by the asynchronous compilation-info callback, so it can return normally before the callback records the error. The interface promises to wait and throw on failure.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: synchronous settle contract over asynchronous compilation diagnostics
- confidence: sure

## The resolve contract excludes the single-sampled scratch path
- where: packages/renderer/src/gpu/types.ts:329 (GpuDevice.resolve)
- scenario: On a canvas without multisampling, TileTextures.scratchFor creates a single-sampled scratch and TileTextures.keep passes it directly to resolve. Both backends implement a color copy for that case. The shared contract describes only a multisampled source, leaving an in-repo caller outside the stated contract for a normal backend configuration.
- evidence: read
- severity: low
- size: line
- cause: resolve documentation omits the single-sampled copy path
- confidence: sure

## Geometry descriptors accept vertex and index buffers in each other's slots
- where: packages/renderer/src/gpu/types.ts:72 (GpuGeometryDesc)
- scenario: Pass a vertex buffer as indexBuffer while assembling a geometry from several uploads. The input type accepts it, WebGPU creates the buffer without INDEX usage, and the draw fails validation when binding it as an index buffer. GpuVertexBufferLayout.buffer likewise accepts an index buffer in a vertex slot.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: createBuffer and geometry descriptors erase the buffer role
- confidence: sure

## A counted uniform write can update a partial vector only on WebGPU
- where: packages/renderer/src/gpu/types.ts:198 (GpuProgram.set)
- scenario: For a declared and looked-up vec4 tint, call set with type vec4 and a count of 3 to update RGB while preserving alpha, following the documented count in numbers. WebGPU updates the first three components and preserves the fourth. WebGL passes the three-number range to uniform4fv, which rejects it and leaves all four components unchanged.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/uniformUpload.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: number-count contract lacks a common partial-element write rule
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

<!-- done: 6 findings, files read: 10 -->
