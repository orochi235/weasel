## A legal shader header comment defeats fragment-output detection
- where: packages/renderer/src/gpu/webgl/fragmentOutputs.ts:19 (fragmentOutputNames)
- scenario: Put a license comment before `#version 300 es` in a custom fragment shader with only an attachment-0 output. GLSL permits comments before the version directive, and scanGlsl handles them. The raw version check returns null before the scanner runs. On an ID target with both writes requested, the device enables the missing attachment and drops its valid mipmaps. It should recognize the actual version and enable only attachment 0.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw version check bypasses comment-aware scanner
- confidence: sure

## A single-sampled target created on a lost context throws during texture creation
- where: packages/renderer/src/gpu/webgl/glTargets.ts:148 (createTarget)
- scenario: The lost-context contract exercised in gpu/targetBytes.test.ts calls createTarget with an ordinary 4×4 descriptor. A real lost WebGL context returns null from createTexture, and the target allocation throws before it can return a nondrawing target with a null FBO. The test only mocks isContextLost and framebuffer status, so the texture allocation still succeeds in the recorder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional texture allocation before lost-context handling
- confidence: sure

## Canvas readback clears another WebGL user's pixel-pack configuration
- where: packages/renderer/src/gpu/webgl/glTargets.ts:269 (readRgba)
- scenario: A shared-context user binds a PIXEL_PACK_BUFFER and configures PACK_ROW_LENGTH for a sequence of readbacks. Between two reads, WeaselRenderer.readPixelsSync unbinds that buffer and zeros the pack fields. The user's next offset-form readPixels fails without the PBO and its row layout is lost. Readback should restore those settings after the isolated CPU read, as it already does for the read framebuffer binding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: temporary pack state is never restored
- confidence: sure

## A resolve loses a scissor installed by another user of the shared context
- where: packages/renderer/src/gpu/webgl/glCache.ts:223 (suspendScissor)
- scenario: After an unscissored pass ends, a shared-context user enables scissor and sets a 2×2 box. A resolve between passes disables it to copy the full rectangle, as WebGLDevice.test.ts exercises, but reads the previous state from the renderer's cache. The restore sees null and leaves scissor disabled. The shared user's next clipped draw or clear applies to the full framebuffer.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: restoration uses cached scissor state across a shared-context boundary
- confidence: sure

## Bitmap uploads depend on a full-sized 2D canvas even when WebGL can hold the image
- where: packages/renderer/src/gpu/webgl/bitmapCanvas.ts:37 (withFlagHonoringSource)
- scenario: Load a large photo via the ImageBitmap path in images/imageLoader.ts on a browser whose 2D canvas area limit is smaller than its WebGL texture limits. A 6000×4000 bitmap can pass the per-side WebGL size check yet exceed a 16-million-pixel 2D canvas limit. With no bitmapAlpha metadata the upload goes through a scratch canvas of that exact size. The upload fails or uses empty pixels even though the bitmap can fit in a WebGL texture.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: design
- cause: alpha conversion requires an unbounded full-image 2D backing store
- confidence: likely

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

<!-- done: 5 findings, files read: 13 -->
