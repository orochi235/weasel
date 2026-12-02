## A whole-texture rewrite at the same size keeps the old image's mip levels
- where: packages/renderer/src/gpu/webgl/glResources.ts:183 (writeTexture)
- scenario: a texture made, then `generateMipmaps`ed (MAX_LEVEL 1000, `mipmapped` true), then `writeTexture` with a new image of the same size. Only level 0 is replaced; `resized` is false, so MAX_LEVEL stays 1000 and `mipmapped` stays true. Minified sampling under a mipmap filter reads levels 1+ still holding the previous image, so a zoomed-out draw shows the old picture blended in. It should drop back to level 0 (MAX_LEVEL 0, `mipmapped = false`) as the resized branch does, or regenerate. `writeSubTexture` has the same gap; the in-tree callers (`GLTextureCache.subImageRGBA`) regenerate after it by hand, so the device contract leaves each caller to remember. The WebGPU twin (`wgpuResources.ts:194`) keeps its levels the same way.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts, packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: mip state reset only on resize
- confidence: likely

## Unpack state is reset only at frame start, while pack state is reset on every read
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:74 (beginFrame), packages/renderer/src/gpu/webgl/glResources.ts:140 (upload)
- scenario: a context shared with another library (three.js leaves `UNPACK_FLIP_Y_WEBGL` true and can bind a `PIXEL_UNPACK_BUFFER`). A texture registered or a font page uploaded between weasel frames, after the other library drew, goes through `upload` under the other library's unpack state: flipped, or read from the bound unpack buffer as an offset. `readRgba` puts back pack state on every call for exactly this reason; `upload` and `writeSubTexture` rely on `beginFrame` having run since the other user touched the context. The same question ("is the pixel-store state ours?") is answered two ways.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: per-frame reset assumed for between-frame uploads
- confidence: likely

## The buffer-write bounds check misses a source range past the end of a subarray view
- where: packages/renderer/src/gpu/bufferWrite.ts:2 (bytesOf)
- scenario: `data = big.subarray(0, 10)` (a view over a larger buffer), `writeBuffer(buf, 0, data, 5, 10)`. `bytesOf` builds `new Uint8Array(data.buffer, data.byteOffset + 5*per, 10*per)`, which succeeds because the underlying buffer is large enough, so `checkBufferWrite` passes. GL's `bufferSubData` then rejects `srcOffset + length > data.length` with INVALID_VALUE and drops the write silently, which is the failure `checkBufferWrite` exists to turn into a throw. It should check `srcOffset + count <= data.byteLength / per` (and `srcOffset >= 0`).
- evidence: read
- severity: low
- size: line
- cause: range checked against the backing buffer, not the view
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
