# renderer.gpu findings

## writeTexture at the same size leaves a mipmapped texture sampling the old image's mip levels
- where: packages/renderer/src/gpu/webgl/glResources.ts:183 (writeTexture)
- scenario: a texture made with `mipmap: true` and given `generateMipmaps`, then `writeTexture` with a new source of the same size → level 0 holds the new pixels, but levels 1+ still hold the old image's mips and `TEXTURE_MAX_LEVEL` stays 1000, so any minified draw shows the old image until someone calls `generateMipmaps` again. The function already drops to level 0 when the size changes (`resized && texture.mipmapped`). It should do the same for any full write to a mipmapped texture, since the doc says "until they do, sampling reads level 0 alone". The caller this can reach: GLTextureCache.ensure (`writeTexture(cached, …)` at line 75) when the id names a mipmapped color-glyph page (`uploadRGBA`).
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: line
- cause: mip validity tracked by size, not content
- confidence: likely

## A sampler the program never set reads whatever unit 0 holds, not the unset texture
- where: packages/renderer/src/gpu/webgl/glCache.ts:205 (bindTextures), called from packages/renderer/src/gpu/webgl/WebGLDevice.ts:220 (draw)
- scenario: a program declares a sampler that no `setTexture` call ever reaches (an optional mask a caller skips). Its uniform keeps GL's default unit 0, and `bindTextures` binds only units `0..program.textures.length`, so with an empty `textures` the sampler reads the texture the previous draw left on unit 0. That can be the open pass's own ids attachment (`beginPass` unbinds only `target.color`), and GL drops a draw that samples its own target. The `unset` field's doc says it stands in "where a program has no texture it can sample, as WebGPU's dummy is", so the two backends answer this case differently. A `textures` entry of `null` is already handled; this case is not.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glCache.ts, packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: unset sampler units not covered by placeholder
- confidence: likely

## readCanvas returns zeros on a caller-supplied context without preserveDrawingBuffer
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:272 (readCanvasSync)
- scenario: a renderer built with `{ gl }`, where the caller made that context with the default `preserveDrawingBuffer: false`, then `readCanvas(rect)` called outside the frame (after the browser composited it) → the drawing buffer has already been cleared, so the read returns all-zero bytes with no error. The interface promises the pixels "as the last frame left them". Nothing in `limits` or `openWebGL` checks or reports the attribute, while the missing-stencil case is checked and refused.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/gpu/webgl/openWebGL.ts
- size: function
- cause: preserveDrawingBuffer assumed, never checked
- confidence: likely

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
