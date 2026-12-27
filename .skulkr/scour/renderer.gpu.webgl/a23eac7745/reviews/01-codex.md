## Whole-image writes remove an opaque target's opaque storage
- where: packages/renderer/src/gpu/webgl/glResources.ts:231 (writeTexture)
- scenario: Create an opaque 32×32 target and replace its color texture with a 32×32 RGBA image with translucent pixels, as the same-size attachment write contract permits. The upload redefines the RGB8 attachment as RGBA, so sampling and destination-alpha blending can now read alpha below 1. An opaque target must keep alpha at 1.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: texture uploads forget the attachment's storage format
- confidence: sure

## Partial writes to opaque targets use the wrong pixel format
- where: packages/renderer/src/gpu/webgl/glResources.ts:260 (writeSubTexture)
- scenario: Patch a 2×2 region of a newly created opaque target's color texture with ordinary RGBA bytes. The patch passes the texture bounds and byte checks, then submits RGBA to RGB8 storage, an incompatible subimage format/type combination. The pixels stay unchanged where the patch should update RGB and preserve implicit alpha 1.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: opaque attachment exposes RGBA8 uploads over RGB8 storage
- confidence: sure

## A full multisample resolve into an opaque target drops the copy
- where: packages/renderer/src/gpu/webgl/glTargets.ts:174 (resolve)
- scenario: Copy a 64×64, four-sample target into a distinct 64×64 opaque single-sample target at (0, 0). This takes the direct multisample blit, but the source is RGBA8 and the destination RGB8. A multisample resolve requires matching formats, so the blit fails and the source is invalidated anyway. The destination should receive the resolved RGB pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct resolve checks the copy rectangle but ignores format compatibility
- confidence: sure

## A caller-supplied straight-alpha canvas double-multiplies translucent colors
- where: packages/renderer/src/gpu/webgl/openWebGL.ts:18 (openWebGL)
- scenario: Pass a WebGL2 context created with `{ stencil: true, premultipliedAlpha: false }` to `WeaselRenderer` and draw half-alpha red over a transparent canvas. The renderer writes premultiplied red with `ONE, ONE_MINUS_SRC_ALPHA`, but the browser treats the drawing buffer as straight alpha and multiplies the red by alpha again when compositing it over the page. The context should either render with the right convention or be rejected at setup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: context setup accepts a compositing convention the draw path cannot honor
- confidence: sure

## Reading canvas pixels changes the shared context's draw target
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:345 (readCanvasSync)
- scenario: A caller sharing its context with `WeaselRenderer` binds its own offscreen draw framebuffer, calls `renderer.readPixelsSync` to inspect the last canvas frame, then continues drawing. Readback binds the default framebuffer to both binding points. The caller's next draw lands on the canvas where it should land offscreen.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readback binds FRAMEBUFFER instead of READ_FRAMEBUFFER
- confidence: sure

## A failed stencil allocation can return a target with no stencil
- where: packages/renderer/src/gpu/webgl/glTargets.ts:43 (renderbuffer)
- scenario: A renderer under GPU resource pressure creates a single-sampled effect target with stencil. If the color texture is allocated and `createRenderbuffer()` returns null for the stencil, the code skips attaching stencil and accepts the still-complete color framebuffer. Clips and stencil fills then draw against a target missing the stencil they requested.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked renderbuffer creation conflates failed allocation with an omitted stencil
- confidence: likely

## Custom integer and shadow samplers accept textures they cannot sample
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:307 (readLinkedUniforms)
- scenario: Register a custom shader using `usampler2D` to read integer texels and pass a registered texture handle in its uniforms. The reflected sampler accepts the handle and gets a unit, but the backend can bind only normalized RGBA8 or R8, including its fallback. WebGL refuses the draw for a sampler/texture type mismatch. A shadow sampler similarly receives color storage instead of a comparison depth texture. Registration or writes should reject these sampler types if the device cannot supply compatible textures.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/gpu/webgl/glResources.ts
- size: design
- cause: sampler reflection promises formats absent from the texture model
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
