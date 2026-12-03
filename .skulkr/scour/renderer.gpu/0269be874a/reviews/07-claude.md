## bytesOf reads past the end of a subarray source, so the two backends answer an overlong write differently
- where: packages/renderer/src/gpu/bufferWrite.ts:2 (bytesOf)
- scenario: `writeBuffer(buf, 0, big.subarray(0, 4), 0, 8)` (or `srcOffset + length` past `data.length`) where `big` is a Float32Array over a larger ArrayBuffer. `bytesOf` builds `new Uint8Array(data.buffer, data.byteOffset + srcOffset*per, count*per)` against the *parent* buffer, so it does not throw while the parent has the bytes; `checkBufferWrite` only checks the destination. On WebGPU (`wgpuResources.ts:100`) the write then sends 16 bytes that belong to whatever follows the view in `big`. On WebGL `gl.bufferSubData(..., srcOffset, length)` raises INVALID_VALUE and drops the write silently. It should throw a RangeError like the destination check, the same on both backends.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/bufferWrite.ts
- size: line
- cause: source range unchecked against the view's own length
- confidence: sure

## GlProgram.ready() throws ShaderCompileError once on a failed link, then reports the program ready
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:104 (ready)
- scenario: a program compiled in the background whose link fails. The first `ready()` call finds COMPLETION_STATUS true and calls `settle()`, which sets `failure` and throws, so `WeaselRenderer.programsReady()` (documented as "asked without waiting") throws out to its caller. `settle` has already set `pending = null`, so a second `ready()` returns `true` without checking `failure`, and a poller that caught the first throw reads the broken program as ready. The WebGPU program's `ready()` never throws. `ready()` should give the same answer on every call: report a failure without throwing, or rethrow `failure` every time.
- evidence: read
- severity: low
- size: line
- cause: ready() routes through settle() and ignores `failure` once pending is cleared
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

<!-- done: 2 findings, files read: 17 -->
