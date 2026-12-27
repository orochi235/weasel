## A shader header comment disables fragment-output detection
- where: packages/renderer/src/gpu/webgl/fragmentOutputs.ts:19 (fragmentOutputNames)
- scenario: A GLSL ES 3.00 fragment shader begins with a license comment before its version directive and declares only a location-0 color output. Draw it to a target with both attachments enabled through GpuDrawState. The version regex fails before scanGlsl can strip the comment, so the draw enables attachment 1 and drops its mipmaps even though the shader has no output there. The identical shader without the comment leaves attachment 1 and its mipmaps alone.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/fragmentOutputs.ts
- size: line
- cause: raw source version check duplicates the scanner's comment-aware version detection
- confidence: sure

## An index-buffer update between frames can write into the shared context caller's VAO
- where: packages/renderer/src/gpu/webgl/glResources.ts:66 (bindBuffer)
- scenario: Draw a geometry, end its pass, and let another user of the shared context bind its own VAO with an element buffer. Update the original geometry's index buffer before beginning the next frame. The cached VAO still matches the original geometry, so bindBuffer skips the actual VAO bind and writes through the other user's element buffer. Resizing can also replace that buffer's store while updating the original buffer's tracked size.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: index-buffer data operations rely on a cached VAO binding between frames
- confidence: sure

## Pixel readback leaves the shared context's pack state changed
- where: packages/renderer/src/gpu/webgl/glTargets.ts:270 (readRgba)
- scenario: A caller sharing the GL context binds a pixel pack buffer for its own readback or sets a pack row length for a padded destination. A renderer canvas or ID read between frames restores the caller's framebuffer binding but leaves the pack buffer unbound and the row layout reset. The caller's next offset-based readPixels fails or its next typed-array read loses the expected padding.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: temporary pixel pack state is never restored
- confidence: sure

## Creating a single-sampled target on a lost context throws before the lost-context path
- where: packages/renderer/src/gpu/webgl/glTargets.ts:148 (createTarget)
- scenario: Create a normal single-sampled target after a WebGL context becomes lost, for example when it is lost between a frame's entry check and target allocation. The color texture is allocated before the framebuffer, so createTexture throws when WebGL returns null. The target's documented lost-context behavior is a null framebuffer that draws nothing.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: texture creation bypasses lost-context handling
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

<!-- done: 4 findings, files read: 13 -->
