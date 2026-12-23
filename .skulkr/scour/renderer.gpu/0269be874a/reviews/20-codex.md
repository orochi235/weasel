## Texture upload accepts byte storage that WebGL cannot read
- where: packages/renderer/src/gpu/types.ts:267 (GpuTextureData), packages/renderer/src/gpu/types.ts:306 (GpuDevice.writeSubTexture)
- scenario: Supply a four-byte Uint32Array containing one packed RGBA pixel to a 1×1 rgba8 upload, or use the same storage for a one-pixel patch. The declared ArrayBufferView and byte-length check accept it. WebGPU reinterprets the view as bytes and uploads the pixel, while WebGL supplies the original Uint32Array to an UNSIGNED_BYTE upload and rejects it. Both should upload the same four bytes under the packed-byte contract.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: WebGL passes the typed view through without byte reinterpretation
- confidence: sure

## WebGPU settle can return before a shader compilation failure is known
- where: packages/renderer/src/gpu/types.ts:204 (GpuProgram.settle)
- scenario: Create a WGSL program with an ordinary shader authoring error such as a misspelled identifier in a validly structured function, then immediately call the documented compile check `settle()`. WebGPU checks the still-null failure and returns successfully. The compilation-info promise reports the error later. The shared API promises a completed compile check, which requires callers to have a way to await WebGPU's result or an explicit readiness precondition.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: synchronous completion contract for asynchronous compilation
- confidence: sure

## The resolve contract omits the single-sampled copy used by retained tiles
- where: packages/renderer/src/gpu/types.ts:327 (GpuDevice.resolve)
- scenario: Implement a GpuDevice wrapper that enforces the documented multisampled-source requirement, then use it with a canvas reporting one sample or no sample count. TileTextures creates its scratch target with zero samples and still calls resolve from keep, so every tile bake fails through the wrapper. Both built-in backends support this sequence by copying the single-sampled color directly. The interface should describe both source cases so an implementation can meet the caller's requirements.
- evidence: read
- severity: low
- size: line
- cause: resolve contract describes only its multisample branch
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
