## Packed texture uploads accept views that WebGL rejects
- where: packages/renderer/src/gpu/types.ts:267 (GpuTextureData), packages/renderer/src/gpu/textureWrite.ts:8 (checkTextureWrite)
- scenario: A caller fills a packed RGBA tile using a Uint32Array with one packed pixel per element. Whole and patch uploads accept ArrayBufferView, and the patch checker accepts the byte count. WebGPU reinterprets the view as Uint8Array, whereas WebGL passes the Uint32Array to its UNSIGNED_BYTE upload, which rejects that view type. Both paths should consume the declared packed bytes.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: inconsistent byte-view normalization
- confidence: sure

## Decoded image uploads can select an unsupported WebGPU destination format
- where: packages/renderer/src/gpu/types.ts:301 (GpuDevice.createTexture)
- scenario: A caller creates an r8 mask texture using a decoded canvas source. The format and data arguments allow this combination, but WebGPU's upload sends the r8unorm destination directly to copyExternalImageToTexture, whose destination formats exclude r8unorm. The upload fails validation instead of filling the texture. The contract should support conversion or exclude the unsupported combination.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: design
- cause: external-image format constraints absent from the upload contract
- confidence: sure

## Program settlement can report success before shader errors arrive
- where: packages/renderer/src/gpu/types.ts:201 (GpuProgram.ready and GpuProgram.settle)
- scenario: A caller creates a WGSL shader with an ordinary compile error and immediately calls settle to catch it before installation. WgpuProgram.settle checks only the failure already reported by the asynchronous compilation info query, so it returns successfully and the error surfaces later. WebGPUDevice also reports compilesInBackground as false even though ready can be false. The contract needs a way to await the actual outcome.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: synchronous settlement contract over asynchronous diagnostics
- confidence: sure

## Geometry descriptors accept vertex and index buffers in each other's roles
- where: packages/renderer/src/gpu/types.ts:57 (GpuVertexBufferLayout), packages/renderer/src/gpu/types.ts:72 (GpuGeometryDesc)
- scenario: A caller assembles indexed geometry from two GPU buffers and accidentally passes its vertex buffer as indexBuffer. Both fields accept the same GpuBuffer type, so the descriptor typechecks. WebGPU allocates distinct vertex and index usages and rejects the binding at draw time. The handle already carries a kind and the descriptor can require the matching kind for each role.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: buffer kind erased from creation and geometry signatures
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

<!-- done: 4 findings, files read: 10 -->
