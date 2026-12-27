## A multisampled resolve into an opaque target fails when the copy covers the source
- where: packages/renderer/src/gpu/webgl/glTargets.ts:165 (resolve)
- scenario: Create a multisampled RGBA8 target and a same-size single-sampled opaque RGB8 target, render into the first, and resolve its full area at (0, 0) as permitted by the device contract. The direct multisample blit requires matching formats, so GL rejects it and the destination keeps its old pixels. A partial copy takes the single-sample intermediate path and avoids that restriction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: intermediate resolve selection ignores destination format
- confidence: sure

## Uploading new pixels to an opaque color attachment removes its opacity
- where: packages/renderer/src/gpu/webgl/glResources.ts:238 (writeTexture)
- scenario: Create a single-sampled opaque target and replace its color texture with same-size RGBA bytes containing transparent pixels. The public texture write accepts the dimensions, then redefines its RGB8 storage as RGBA. The target now samples the uploaded alpha and uses it in destination-alpha blending, despite the opaque target contract.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: opaque storage format is missing from texture metadata
- confidence: sure

## A shared context's scissor can silently clip a finished tile bake
- where: packages/renderer/src/gpu/webgl/glTargets.ts:159 (resolve)
- scenario: Start a multi-call tile bake on an untiled renderer, then let another user of the shared context enable a small scissor before calling the bake's finish. The prior tile draw restored the default canvas binding and cached scissor as disabled. The finish path calls TileTextures.keep and resolves without a new beginFrame. The cached setScissor(null) skips the GL disable, so the blit copies only the scissored area and the rest of the tile keeps zero or pooled pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glCache.ts
- size: function
- cause: resolve trusts cached scissor state between frames
- confidence: sure

## Failed target allocation can leak attachments or accept the canvas as the target
- where: packages/renderer/src/gpu/webgl/glTargets.ts:96 (createTarget)
- scenario: Allocate a large ID target under GPU memory pressure. If creation of its ID texture throws after its color texture was allocated, the color texture escapes the cleanup at the end of createTarget. If framebuffer creation instead returns null on a live context, the attachment calls address the default framebuffer and fail, yet its completeness can pass the check and return a target that binds the canvas. Rejecting an allocation should free the resources already created and leave no usable target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete rollback and unchecked framebuffer allocation
- confidence: likely

## Integer and shadow samplers receive textures that cannot be sampled through them
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:307 (readLinkedUniforms)
- scenario: Link a custom GLSL program with an active usampler2D or sampler2DShadow and set it through the same texture-handle API as sampler2D. Reflection advertises the sampler and setTexture accepts the binding, but the device can only bind normalized color storage, including for its unset fallback. WebGL rejects the incompatible draw, leaving the canvas unchanged. These declarations need compatible storage or an explicit unsupported-program error.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/gpu/webgl/glCache.ts, packages/renderer/src/gpu/webgl/glResources.ts
- size: design
- cause: sampler assignment ignores storage and comparison requirements
- confidence: sure

## A supplied straight-alpha canvas premultiplies rendered colors twice at presentation
- where: packages/renderer/src/gpu/webgl/openWebGL.ts:16 (openWebGL)
- scenario: Create a transparent WebGL2 context with stencil enabled and premultipliedAlpha set to false, supply it as gl, and draw a half-transparent red fill on a transparent canvas over a black page. The renderer writes premultiplied red 0.5 with alpha 0.5 as usual, but the browser interprets the buffer as straight alpha and weights that red by alpha again. The page sees a contribution of about 0.25 instead of 0.5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: externally supplied contexts bypass the presentation alpha requirement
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

<!-- done: 6 findings, files read: 10 -->
