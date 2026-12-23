## Packed texture bytes can upload on WebGPU and fail on WebGL
- where: packages/renderer/src/gpu/types.ts:267 (GpuTextureData)
- scenario: Store RGBA pixels as packed words in a Uint32Array and pass its view as the documented tightly packed bytes, either for a whole image or a patch. WebGPU reinterprets the view as bytes while WebGL passes the Uint32Array directly to texImage2D or texSubImage2D with UNSIGNED_BYTE, which rejects that view type. Both backends should upload the same bytes.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: WebGL uploads preserve the caller's view type instead of reinterpreting the byte range
- confidence: sure

## WebGPU settle can return before a shader's compilation failure is known
- where: packages/renderer/src/gpu/types.ts:204 (GpuProgram.settle)
- scenario: Create a WGSL program with an invalid expression and immediately call settle to catch compilation errors before installing it. The WebGPU implementation only checks a failure field populated asynchronously, so this call returns successfully while compilation diagnostics are pending. The declared contract promises that settlement waits and throws on failure.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: synchronous settlement contract over asynchronous WebGPU diagnostics
- confidence: sure

## Bitmap alpha metadata is accepted for sources that ignore it
- where: packages/renderer/src/gpu/types.ts:265 (GpuTextureData)
- scenario: An uploader that handles both ImageData and ImageBitmap supplies bitmapAlpha: 'premultiplied' and premultiply: false to each source. The call typechecks for ImageData, but that source is interpreted as straight RGBA and the metadata cannot tell either backend to interpret its bytes as premultiplied. Restrict bitmapAlpha to the bitmap variant so the caller must handle the other source types explicitly.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts
- size: design
- cause: bitmap-only metadata lives on the shared image-source variant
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
