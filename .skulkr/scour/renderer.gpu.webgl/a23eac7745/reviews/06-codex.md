## A leading shader comment disables fragment-output detection
- where: packages/renderer/src/gpu/webgl/fragmentOutputs.ts:19 (fragmentOutputNames)
- scenario: Put a license comment before the valid version directive in a GLSL ES 3.00 color-only shader. Draw it into an ID target with both writes requested. The raw prefix check bypasses the comment-aware scanner, so the draw enables the unwritten ID attachment and invalidates its mipmaps. The same shader without the comment enables only color and preserves the ID mipmaps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: version check runs before comment handling
- confidence: sure

## Resolving between passes clobbers another context user's scissor
- where: packages/renderer/src/gpu/webgl/glCache.ts:223 (suspendScissor)
- scenario: End an unscissored pass, let another user of the shared context enable a 2×2 scissor, then call resolve outside a pass. This is the sequence exercised by the shared-scissor resolve test. The resolve correctly copies its full extent, but it leaves the actual scissor disabled because it saves the earlier pass's cached state. The other user's next draw under its existing scissor can overwrite neighboring pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: scissor restoration uses stale cached state
- confidence: sure

## Single-sampled targets throw on the context-loss path meant to return an inert target
- where: packages/renderer/src/gpu/webgl/glTargets.ts:150 (createTarget)
- scenario: When the context is lost just before a normal single-sampled target allocates its color texture, createTexture returns no GL handle and the allocation throws. The target allocator explicitly handles a lost context by accepting null GL handles and returning an inert target, but even an ordinary color-only target cannot reach that path if the loss is observed during texture creation.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: function
- cause: texture allocation bypasses lost-context handling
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

<!-- done: 3 findings, files read: 13 -->
