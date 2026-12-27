## Drawing without a fragment output invalidates mipmaps on its attachment

- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:273 (draw)
- scenario: Populate an id target and generate mipmaps on its id texture. Draw into it with an explicit color-only GLSL program created with `ids: false` and a draw state that enables ids. The program has no output at location 1, but the device disables sampling the id mipmaps anyway. WebGPU checks the program's actual outputs before invalidating an attachment's mips.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: design
- cause: write tracking uses draw flags alone
- confidence: likely

## A whole upload silently changes an opaque target into a target with alpha

- where: packages/renderer/src/gpu/webgl/glResources.ts:237 (writeTexture)
- scenario: Create a 32×32 single-sampled target with `opaque: true`, then call the documented whole-texture write on its color texture with 32×32 RGBA bytes whose alpha is 0. The upload respecifies RGB8 as RGBA. Sampling the attachment returns alpha 0 and subsequent draws blend against alpha 0, although an opaque target promises alpha 1.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: design
- cause: target's storage format is lost before upload
- confidence: sure

## Partial uploads into an opaque target use an incompatible external format

- where: packages/renderer/src/gpu/webgl/glResources.ts:260 (writeSubTexture)
- scenario: Create an opaque target and patch part of its color texture with valid RGBA bytes using `writeSubTexture`. The attachment is RGB8, but the update passes RGBA to `texSubImage2D`. WebGL rejects the format and the patch never appears.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: design
- cause: subimage format derived from the public byte layout instead of storage
- confidence: sure

## A direct resolve from a multisampled target to an opaque target fails

- where: packages/renderer/src/gpu/webgl/glTargets.ts:174 (resolve)
- scenario: Resolve an entire 64×64 multisampled target into a distinct 64×64 single-sampled opaque target at the origin. That branch blits directly from multisampled RGBA8 to RGB8. WebGL requires matching formats for a multisampled color blit, so the destination stays unchanged and the source is still invalidated. An ordinary single-sampled color copy between these targets can convert formats.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: direct resolve condition checks extent but omits format
- confidence: sure

## An oversized replacement image is cached as uploaded while the old image remains on the GPU

- where: packages/renderer/src/gpu/webgl/glResources.ts:239 (writeTexture)
- scenario: Replace a registered 2048×2048 image with a decoded 9000×1000 image on a context whose maximum texture size is 8192. WebGL rejects the upload without throwing a JavaScript exception. The renderer records the new dimensions and GLTextureCache remembers the replacement as uploaded, so further draws keep sampling the old image. The same input on first creation returns a texture with no level 0 instead of surfacing the size error.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: texture size never checked against the context limit
- confidence: sure

## Draw eligibility uses a fractional viewport that WebGL has already truncated

- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:257 (draw)
- scenario: Set a viewport of width 0.75 and height 32 on a mipmapped target, as can happen when a caller animates a viewport toward zero. The integer WebGL viewport has width 0, but the device tests the original width, issues the draw, and invalidates the texture's mipmaps even though the draw can write no pixels.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glCache.ts
- size: function
- cause: viewport tracking and submission use different coordinates
- confidence: sure

## A valid 16-bit triangle index becomes a primitive restart

- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:281 (draw)
- scenario: Use the documented triangle-list geometry API with 65,536 vertices and a Uint16Array containing the triangle indices 65533, 65534, and 65535. WebGL2 treats 65535 as fixed-index primitive restart and drops the triangle. WebGPU's triangle list uses it as the final vertex.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts, packages/renderer/src/gpu/types.ts
- size: design
- cause: uint16 API does not account for WebGL2's reserved restart index
- confidence: sure

## Files read

packages/renderer/src/gpu/webgl/GlProgram.ts
packages/renderer/src/gpu/webgl/WebGLDevice.ts
packages/renderer/src/gpu/webgl/bitmapCanvas.ts
packages/renderer/src/gpu/webgl/contextAttributes.ts
packages/renderer/src/gpu/webgl/glCache.ts
packages/renderer/src/gpu/webgl/glResources.ts
packages/renderer/src/gpu/webgl/glTargets.ts
packages/renderer/src/gpu/webgl/glUniformTypes.ts
packages/renderer/src/gpu/webgl/openWebGL.ts
packages/renderer/src/gpu/webgl/uniformUpload.ts

<!-- done: 7 findings, files read: 10 -->
