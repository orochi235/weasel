# renderer.gpu findings

## bytesOf never checks that `srcOffset + length` stays inside the view, so WebGPU writes bytes past it and WebGL drops the write
- where: packages/renderer/src/gpu/bufferWrite.ts:2 (bytesOf)
- scenario: `writeBuffer(buf, 0, view, 2, 4)` where `view = new Float32Array(pool, 0, 4)` is a window on a larger ArrayBuffer. `bytesOf` builds `new Uint8Array(view.buffer, view.byteOffset + 8, 16)`, which is legal because it stays inside the *underlying* buffer, though it runs 8 bytes past the view's end. `checkBufferWrite` passes because it checks only the destination. WebGPU (`wgpuResources.ts:100`) then uploads 8 bytes of whatever follows the view in the pool. WebGL's `bufferSubData(target, 0, view, 2, 4)` raises INVALID_VALUE and writes nothing (`glResources.ts:83`). Neither backend throws. A source range past the view should throw a RangeError, as a destination range past the buffer already does.
- evidence: read (bufferWrite.ts, glResources.ts:78-83, wgpuResources.ts:97-107)
- severity: medium
- fix: packages/renderer/src/gpu/bufferWrite.ts
- size: line
- cause: source range unchecked against view length
- confidence: sure

## KHR_parallel_shader_compile is enabled once per device and never again after a context restore
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:31 (constructor)
- scenario: `webglDevice` is a `createPart` keyed on the `gl` object, and a restored context keeps that object, so the same device lives on. WebGL disables every extension on loss, and an app has to call `getExtension` again after restore. Only the constructor ever calls `getExtension('KHR_parallel_shader_compile')`. So after a restore, `completionStatus` is still set and `compilesInBackground` still reports true, yet the extension is off. Each `GlProgram` constructor then flushes instead of settling, and each `ready()` poll calls `getProgramParameter(handle, COMPLETION_STATUS_KHR)`. That raises INVALID_ENUM and prints a WebGL console warning on every poll, then blocks in `settle`. The result: warm-up polling (`warmPrograms.ts`) blocks the frame on every compile, and every poll logs a GL error. The fix is to re-query the extension on restore, or in `beginFrame` once the context is not lost.
- evidence: read (WebGLDevice.ts:28-35; GlProgram.ts:104-111; no other `getExtension('KHR_parallel_shader_compile')` in packages/renderer/src)
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: extension enabled only at construction
- confidence: likely

## writeSubTexture has no bounds or length check, so a patch past the texture drops without a word on WebGL
- where: packages/renderer/src/gpu/webgl/glResources.ts:194 (writeSubTexture)
- scenario: Take a 256×256 atlas and `writeSubTexture(tex, 250, 0, 10, 10, bytes)`, a rect that runs past the right edge, or pass `bytes` shorter than `width*height*4`. `texSubImage2D` raises INVALID_VALUE or INVALID_OPERATION and the patch never arrives. Nothing throws, and the texture keeps its old texels. WebGPU raises an uncaptured validation error for the same call. `checkBufferWrite` makes buffer writes throw one RangeError on both backends for exactly this reason ("which either backend drops with an error"). Texture patches don't get that treatment, so the same caller mistake has two different outcomes.
- evidence: read (glResources.ts:194-207, wgpuResources.ts:184-212, bufferWrite.ts:8-12)
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts, packages/renderer/src/gpu/webgpu/wgpuResources.ts (shared check beside bufferWrite.ts)
- size: function
- cause: missing range check on texture patch
- confidence: sure

## Files read
packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/textureSize.ts
packages/renderer/src/gpu/types.ts
packages/renderer/src/gpu/uniformTypes.ts
packages/renderer/src/gpu/vertexLayout.ts
packages/renderer/src/gpu/webgl/GlProgram.ts
packages/renderer/src/gpu/webgl/WebGLDevice.ts
packages/renderer/src/gpu/webgl/bitmapCanvas.ts
packages/renderer/src/gpu/webgl/contextAttributes.ts
packages/renderer/src/gpu/webgl/glCache.ts
packages/renderer/src/gpu/webgl/glResources.ts
packages/renderer/src/gpu/webgl/glTargets.ts
packages/renderer/src/gpu/webgl/openWebGL.ts
packages/renderer/src/gpu/webgl/uniformUpload.ts

<!-- done: 3 findings, files read: 17 -->
