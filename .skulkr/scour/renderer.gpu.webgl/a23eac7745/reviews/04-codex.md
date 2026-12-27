## A whole-image upload removes a target's opacity guarantee
- where: packages/renderer/src/gpu/webgl/glResources.ts:231 (writeTexture)
- scenario: Create an opaque target and upload same-size RGBA pixels with zero alpha through its exposed color texture. The attachment passes the size check, and texImage2D redefines its RGB8 storage as RGBA. Sampling and destination-alpha blending now see the supplied alpha, though the target promises alpha 1.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: design
- cause: opaque storage format is missing from the texture metadata
- confidence: sure

## A whole multisample resolve into an opaque target is rejected by WebGL
- where: packages/renderer/src/gpu/webgl/glTargets.ts:174 (resolve)
- scenario: Resolve a 64 × 64 RGBA8 multisampled target into an opaque 64 × 64 target at (0, 0). The whole-image path skips the single-sampled intermediate and blits directly into RGB8. A multisample color blit requires matching formats, so WebGL leaves the destination unchanged and the function still invalidates the source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct multisample resolve assumes the destination format matches
- confidence: sure

## An empty viewport–scissor intersection discards valid mipmaps
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:273 (draw)
- scenario: Generate mipmaps on a 64 × 64 target and draw with a viewport covering its left half and a scissor covering its right half. Both rectangles individually have area inside the target, so the draw marks level 0 dirty. No fragment can pass the scissor, but later minified draws sample only level 0 until the mipmaps are regenerated.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: function
- cause: viewport and scissor emptiness are checked independently
- confidence: sure

## Integer samplers accept textures that WebGL cannot sample through them
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:307 (readLinkedUniforms)
- scenario: A GLSL shader declares an active usampler2D to read unsigned byte channels as integers. Reflection registers the sampler and setTexture accepts a texture created as rgba8, but the available rgba8 and r8 formats are normalized, and even the unset fallback is normalized. WebGL rejects the resulting draw for a sampler/texture type mismatch instead of rejecting the unsupported sampler or binding a compatible integer texture.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/gpu/webgl/glResources.ts
- size: design
- cause: sampler types are registered without matching texture format support
- confidence: sure

## A failed intermediate resolve is cached and the source is discarded
- where: packages/renderer/src/gpu/webgl/glTargets.ts:144 (ensureResolved)
- scenario: Render into a large multisampled scratch target and resolve a tile for the first time while GPU memory is tight. If allocating the additional full-size renderbuffer fails, the intermediate framebuffer is incomplete. The code caches it, both blits fail, and the source attachment is still invalidated. Retrying after memory is freed reuses the incomplete framebuffer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: intermediate framebuffer is published without a completeness check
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

<!-- done: 5 findings, files read: 10 -->
