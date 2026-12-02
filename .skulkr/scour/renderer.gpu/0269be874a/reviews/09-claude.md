## `GlProgram.ready()` throws for a failed program the first time, then answers `true`
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:104 (ready)
- scenario: a background-compiled program whose shader fails to compile. `ready()` sees `COMPLETION_STATUS_KHR` true and calls `settle()`, which sets `pending = null` and throws `ShaderCompileError`. The type says `ready` answers "asked without waiting", and `WeaselRenderer.programsReady()` (`contextResources.ts:89`) passes the throw straight to its caller. A second call finds `pending === null` and returns `true`. One question gets a throw on the first ask and `true` on the next, and neither says "failed". `warmPrograms` has to wrap it in try/catch because of this. It should answer without throwing (finished means `true`, and the failure surfaces at `settle`/draw), or throw every time.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: ready delegates to settle, which throws once and then forgets
- confidence: sure

## An `ImageBitmap` uploaded straight (`premultiply: false`) loses its color channels where alpha is low, on WebGL only
- where: packages/renderer/src/gpu/webgl/bitmapCanvas.ts:30 (withFlagHonoringSource)
- scenario: `GLTextureCache.upload(id, bitmap)` keeps a font atlas straight (`premultiply: false`). An MTSDF atlas carries a distance field in alpha too. On WebGL every bitmap is drawn into a 2D canvas, which stores premultiplied 8-bit texels. The texImage2D then un-premultiplies them. So RGB is quantized to `round(c·a/255)` and divided back, and where alpha is 0 it becomes 0. The distance field's RGB is destroyed near and outside the glyph edge. WebGPU's `copyExternalImageToTexture(..., premultipliedAlpha: false)` keeps the bitmap's texels exactly. The two backends draw the same atlas differently.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/bitmapCanvas.ts, packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: straight upload routed through a premultiplying 2D canvas
- confidence: likely

## `writeSubTexture` sends an out-of-range patch to GL unchecked, though `writeBuffer` throws for the same case
- where: packages/renderer/src/gpu/webgl/glResources.ts:195 (writeSubTexture)
- scenario: take `writeSubTexture(tex, x, y, w, h, data)` with `x + w > texture.width`, `y + h > texture.height`, or `data` shorter than `w·h·texel`. An example is an atlas patch computed against a page size that `writeTexture` has since changed. GL raises INVALID_VALUE or INVALID_OPERATION, nothing reaches the texture, and nothing is reported. WebGPU fails too, but only through an asynchronous validation error. `writeBuffer` makes this call the other way (`checkBufferWrite` throws a RangeError "which either backend drops with an error"), so the two writes answer the same question two ways. The GL texture already records `width`/`height`, so a bounds check is a few lines.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts, packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: function
- cause: missing bounds check on texture writes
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
