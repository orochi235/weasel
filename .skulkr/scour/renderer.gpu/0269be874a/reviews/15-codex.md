## The WebGL device leaves its restore listener attached after the final release
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:34 (constructor)
- scenario: Open a renderer on a canvas kept by the host app, then dispose the final renderer. Its anonymous restore handler still runs on future restorations and retains the device, including the state its cache last held.
- evidence: read
- severity: low
- size: function
- cause: restore handler has no release path
- confidence: sure

## Rendering new IDs leaves old ID mip levels sampleable
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:176 (beginPass)
- scenario: Generate mipmaps for an ID target's ids texture and enable mipmap sampling. Clear and redraw the IDs, then sample the attachment minified in another pass. The old IDs remain in the sampled mip levels even though level zero holds the new frame. The same pass invalidates the color attachment's mips.
- evidence: read
- severity: medium
- size: function
- cause: pass invalidation omits the ID attachment
- confidence: sure

## Uploading packed bytes in a Uint32Array fails on WebGL
- where: packages/renderer/src/gpu/webgl/glResources.ts:168 (upload)
- scenario: A caller packs an RGBA8 image as one Uint32Array word per pixel and passes its view as the documented packed bytes. WebGL receives the Uint32Array with UNSIGNED_BYTE, rejects the array type, and leaves the texture uninitialized. The same mismatch affects writeSubTexture at lines 243–246, whose byte length check passes even when the upload will fail. WebGPU's upload uses the view's underlying bytes.
- evidence: read
- severity: medium
- size: function
- cause: byte upload forwards the caller's element type to GL
- confidence: sure

## A rejected whole-texture upload can change the tracked dimensions
- where: packages/renderer/src/gpu/webgl/glResources.ts:220 (writeTexture)
- scenario: Replace a 32×32 RGBA texture with a 64×64 decoded image sheet whose packed byte view accidentally contains only one 32×32 tile. GL rejects the short upload without throwing JavaScript, but the handle starts reporting 64×64 in write checks. A later patch outside the real 32×32 allocation passes those checks and is dropped by GL.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glResources.ts, packages/renderer/src/gpu/textureWrite.ts
- size: function
- cause: whole packed upload lacks the byte-size validation used for patches
- confidence: sure

## A padded tile still resolves only a partial multisample rectangle on ANGLE Metal
- where: packages/renderer/src/gpu/webgl/glTargets.ts:117 (resolve)
- scenario: RetainedSurfaces resolves an edge tile smaller than its reusable multisample scratch target into a surface atlas. The workaround routes the resolve through an intermediate buffer, but the multisample blit still uses the edge tile's partial width and height. On the backend described in the comment, it can resolve outside that rectangle into the intermediate buffer instead of performing the whole-buffer resolve the workaround calls for.
- evidence: read
- severity: low
- size: line
- cause: intermediate resolve uses tile extents instead of source extents
- confidence: likely

## Multisample byte accounting uses the request instead of the allocation
- where: packages/renderer/src/gpu/webgl/glTargets.ts:73 (createTarget)
- scenario: Request two samples on WebGL hardware that allocates four for RGBA8. GL can round the renderbuffer request up to a supported count. The target then reports two samples and half the actual color storage, undercharging the renderer's target memory budget.
- evidence: read
- severity: medium
- size: function
- cause: the actual renderbuffer sample count is never queried
- confidence: sure

## Sampler lookup accepts names deliberately left out of lookupUniforms
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:278 (setTexture)
- scenario: A shader declares and uses two samplers, but the caller looks up only the first and then calls setTexture for the second through a generic binding routine. The GPU contract says omitted names are ignored by every setter. Reflection placed the second sampler in samplerUnits, so the setter changes what it samples even though has for that name answers false.
- evidence: read
- severity: low
- size: function
- cause: link reflection bypasses the setter's lookup allowlist
- confidence: sure

## Inactive tail elements of a declared sampler array can throw during binding
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:286 (setTexture)
- scenario: A custom shader declares sampler2D images[4] and samples only images[0]. The caller records the declared array and iterates the four slots when binding its textures. If the linker reports active size one, array('images') still exposes size four, but setTexture for slot one throws. The declared slot should be accepted with no GL write for an optimized-out element.
- evidence: read
- severity: medium
- size: function
- cause: reflected active length is used as the public index bound
- confidence: sure

## A new frame can inherit another user's draw buffer selection
- where: packages/renderer/src/gpu/webgl/glCache.ts:111 (setDrawBuffers)
- scenario: A context-sharing host changes an ID framebuffer's drawBuffers between renderer frames, for example to update only IDs. The renderer's next beginFrame resets the cache but keeps its remembered selection for that framebuffer. If the renderer again requests the selection it last used, it skips the GL call and can silently omit color or ID writes.
- evidence: read
- severity: medium
- size: function
- cause: frame reset preserves a cache of mutable framebuffer state
- confidence: sure

## Deferred uniform lookup reads later mutations to the caller's scratch list
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:155 (lookupUniforms)
- scenario: A caller reuses a string array to look up the uniforms of two programs, clearing and refilling it after each call. A synchronous link records the names present at each call. With parallel compile, the first pending lookup retains the scratch array and reads the second program's names when it settles, so the first program's setters silently stop working. lookupUniformArrays likewise retains the caller's map and declaration records.
- evidence: read
- severity: low
- size: function
- cause: deferred lookup retains caller-owned mutable inputs
- confidence: sure

## Mutating a sampling options object defeats a later explicit setSampling
- where: packages/renderer/src/gpu/webgl/glResources.ts:193 (createTexture)
- scenario: Create a texture with a mutable options object whose min filter is nearest. Change that object's min filter to linear and call setSampling with the updated object. The texture's cached sampling was aliased to the input, so the equality test says nothing changed and GL continues using nearest.
- evidence: read
- severity: medium
- size: line
- cause: cached GL state aliases caller-owned sampling options
- confidence: sure

## Cross-realm ImageBitmap uploads skip premultiplication conversion
- where: packages/renderer/src/gpu/webgl/bitmapCanvas.ts:31 (withFlagHonoringSource)
- scenario: A same-origin iframe creates a straight-alpha ImageBitmap and hands it to a GPU device in the parent window for a premultiplied upload. The parent realm's instanceof test fails, so the image goes directly to GL, which ignores the premultiply flag for ImageBitmap. Translucent pixels then have straight RGB in a premultiplied texture.
- evidence: read
- severity: low
- size: function
- cause: bitmap detection depends on the current realm's constructor
- confidence: sure

## Files read

packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/textureSize.ts
packages/renderer/src/gpu/textureWrite.ts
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
<!-- done: 12 findings, files read: 18 -->
