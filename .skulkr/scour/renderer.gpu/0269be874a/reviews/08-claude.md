# renderer.gpu — blind review findings

No defect survived checking. Paths traced and found correct: buffer writes (element vs byte offsets, DataView, zero
length), index-buffer binding through the owning VAO, texture upload and unpack state, mipmap level clamping,
sampling merge, sampler unit allocation and placeholder binding (deleted / drawn-into textures), id-target draw
buffers through clear, draw and resolve, the MSAA resolve via a scratch buffer and its format match (null-data
targets are RGBA8), scissor save/restore around resolve, read-back pack state, program background compile,
lost-context settle and failure cleanup, device retain/dispose, and the WebGPU sampler's matching mipmap decision.

Considered and left out as unreachable by current callers: `writeTexture`/`writeSubTexture` at the same size leave a
mipmapped texture's old levels in place (every caller that mipmaps regenerates after a write; `GLTextureCache.ensure`
rewrites only textures it never mipmaps).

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

<!-- done: 0 findings, files read: 17 -->
