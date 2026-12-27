## Leading shader comments hide the actual fragment outputs
- where: packages/renderer/src/gpu/webgl/fragmentOutputs.ts:19 (fragmentOutputNames)
- scenario: Prepend a license comment to a GLSL ES 3.00 color-only fragment shader, compile with ID injection disabled, and draw into an ID target with both writes requested. The version check falls back to both attachments, so attachment 1 is enabled and its mipmaps are invalidated even though the program has no output there. The same shader without the comment routes only color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Version detection runs on raw source before comment removal.
- confidence: sure

## Large bitmaps can fail in the scratch canvas before a valid WebGL upload
- where: packages/renderer/src/gpu/webgl/bitmapCanvas.ts:39 (withFlagHonoringSource)
- scenario: Load a 6000 × 4000 photo through the renderer's normal bitmap loader on a browser whose 2D canvas area limit is about 16 megapixels but whose WebGL texture limit is 8192 or larger. The texture size passes the WebGL check, then the upload requires a 24-megapixel 2D scratch canvas. On that browser the intermediate cannot draw the image, so the result can be a blank image or a failed upload for a photo the GPU could hold.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: design
- cause: The scratch canvas must hold the entire image in one allocation.
- confidence: likely

## An index update can write into another tenant's index buffer
- where: packages/renderer/src/gpu/webgl/glResources.ts:66 (bindBuffer)
- scenario: A draw leaves geometry A's VAO in the device cache. A second user of the shared GL context binds its own VAO B. Between frames, the application calls writeBuffer or resizeBuffer for A's index buffer. The cached VAO bind is skipped and the update goes to B's element buffer. A keeps its old indices, and B's mesh may be corrupted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Buffer updates use a VAO's element binding and trust cached VAO state across calls.
- confidence: sure

## Precompiling a textured shader replaces the shared context's current program
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:353 (assignSamplerUnit)
- scenario: With an application program bound on a shared context, call WeaselRenderer.registerProgram for a custom shader using a sampler2D. Linked sampler setup makes the new renderer program current. The application's next uniform write or draw still uses its own locations and geometry, but GL now applies it against the renderer program. Precompiling a shader with no samplers does not change the current program.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlCache.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: function
- cause: Link-time sampler initialization does not restore the previous program.
- confidence: sure

## Target creation throws on a lost context before reaching its lost-framebuffer path
- where: packages/renderer/src/gpu/webgl/glTargets.ts:148 (createTarget)
- scenario: The context becomes lost before a single-sampled target's allocation, for example when the renderer needs an effect target after starting a frame. The first color texture allocation gets null from createTexture and throws. The target's documented null-framebuffer result on loss is only reached if allocation gets past the textures.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: The lost-context check covers framebuffers and renderbuffers but not the preceding attachment texture allocation.
- confidence: sure

## Canvas pixel readback leaves a shared context's pixel pack buffer unbound
- where: packages/renderer/src/gpu/webgl/glTargets.ts:270 (readRgba)
- scenario: An application using the shared WebGL context binds a PIXEL_PACK_BUFFER for offset-based readback and calls WeaselRenderer.readPixelsSync before issuing that read. The renderer temporarily switches the read framebuffer and restores that binding, but it leaves the pack buffer unbound and overwrites the application's row layout. The following offset-based read fails with INVALID_OPERATION because there is no pack buffer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Pack-state overrides are left in place after CPU readback.
- confidence: sure

## Files read

packages/renderer/src/gpu/webgl/GlProgram.ts
packages/renderer/src/gpu/webgl/WebGLDevice.ts
packages/renderer/src/gpu/webgl/bitmapCanvas.ts
packages/renderer/src/gpu/webgl/contextAttributes.ts
packages/renderer/src/gpu/webgl/fragmentOutputs.ts
packages/renderer/src/gpu/webgl/glCache.ts
packages/renderer/src/gpu/webgl/glResources.ts
packages/renderer/src/gpu/webgl/glStages.ts
packages/renderer/src/gpu/webgl/glTargets.ts
packages/renderer/src/gpu/webgl/glUniformTypes.ts
packages/renderer/src/gpu/webgl/linkedUniforms.ts
packages/renderer/src/gpu/webgl/openWebGL.ts
packages/renderer/src/gpu/webgl/uniformUpload.ts

<!-- done: 6 findings, files read: 13 -->
