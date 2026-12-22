## Packed texture uploads reject valid byte views on WebGL
- where: packages/renderer/src/gpu/webgl/glResources.ts:143 (upload)
- scenario: Use a DataView or Uint32Array over four packed RGBA8 bytes to upload a 1×1 texture, or pass the same view to writeSubTexture. The API takes ArrayBufferView and specifies packed bytes, but WebGL's UNSIGNED_BYTE upload requires a compatible byte typed array. It rejects the original view, even after the patch byte-count check passes.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: raw view passed to a typed GL upload
- confidence: sure

## A failed whole-texture write changes the recorded dimensions
- where: packages/renderer/src/gpu/webgl/glResources.ts:221 (writeTexture)
- scenario: Replace an ordinary texture with a canvas whose width exceeds the device's reported maximum. GL rejects the redefinition and keeps the original level 0. The wrapper still records the new size, invalidates the old mip state, and subsequently accepts patches outside the actual texture.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: metadata committed after a rejected GL upload
- confidence: sure

## An unloaded image is sized from its layout box
- where: packages/renderer/src/gpu/textureSize.ts:6 (textureSize)
- scenario: Assign a URL to an HTMLImageElement created with new Image(64, 64) and submit it before decoding finishes. Its natural dimensions are zero but its configured width and height are 64. The helper reports a 64×64 source even though there are no decoded texels, allowing the attachment-size check to accept a replacement that cannot upload.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glResources.ts
- size: line
- cause: zero intrinsic size treated as absent
- confidence: sure

## Rounded multisample allocations are reported at their requested size
- where: packages/renderer/src/gpu/webgl/glTargets.ts:50 (createTarget)
- scenario: Request two samples on a context that has four-sample RGBA8 and depth-stencil renderbuffers but no two-sample mode. WebGL rounds the request up. The target says it has two samples and undercounts multisample attachment memory by half. If the formats round to different counts, the framebuffer is incomplete and creation still returns it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: requested sample count used as allocated sample count
- confidence: sure

## Drawing into the id attachment leaves its mip levels stale
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:169 (beginPass)
- scenario: Generate mipmaps on a target's exposed ids texture, then clear that target's color attachments or draw new ids into it. Only the color texture has its mip levels invalidated. The ids texture subsequently samples old ids on minification, although its base level contains the new ids.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: mip invalidation covers only attachment zero
- confidence: sure

## Canvas drawing can stay disabled by a previous context user
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:77 (beginFrame)
- scenario: A shared-context client binds the default framebuffer and calls drawBuffers([gl.NONE]) for a stencil-only pass. The renderer begins its next frame and enables the color mask, but never restores the default framebuffer's BACK draw buffer, so subsequent canvas passes produce no color.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: default framebuffer draw buffer assumed to be BACK
- confidence: sure

## A canvas read can silently use a disabled read buffer
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:276 (readCanvasSync)
- scenario: A shared-context client sets readBuffer(gl.NONE) on the default framebuffer. The renderer can still paint the canvas, but readCanvasSync binds that framebuffer without selecting BACK. GL rejects the read and the caller receives the newly allocated all-zero array.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: default framebuffer read buffer assumed to be BACK
- confidence: sure

## Frame reset keeps stale draw-buffer entries for shared framebuffers
- where: packages/renderer/src/gpu/webgl/glCache.ts:40 (reset)
- scenario: After an id-target pass, another shared-context user obtains the still-bound framebuffer and disables its id draw buffer. In the next frame, a color clear or draw requesting both outputs can skip drawBuffers because the WeakMap still says both. The id attachment retains old pixels.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: per-framebuffer state survives frame reset
- confidence: sure

## Reflected sampler array aliases allocate duplicate texture units
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:276 (setTexture)
- scenario: Look up u_images[0] and write it directly with setTexture, then write index 0 through the bare u_images name. Reflection allocated a block under u_images, but the indexed lookup allocates an extra unit and rewrites the shader's slot-0 binding. The following bare-name write changes the old unit, so the shader keeps sampling the earlier texture.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: reflected and looked-up sampler names resolve independently
- confidence: sure

## Reflected samplers bypass the explicit uniform lookup list
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:276 (setTexture)
- scenario: Call lookupUniforms with only u_scale for a shader that also declares an active u_image. has('u_image') is false, yet setTexture('u_image', texture) changes the draw, since reflection put the name in samplerUnits. The lookup contract says omitted names are ignored by every setter.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: sampler reflection doubles as setter authorization
- confidence: sure

## Raw integer writes can disconnect a sampler from its assigned unit
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:237 (set1i)
- scenario: A caller looks up two samplers, uses the conventional GLSL uniform1i-style set1i call to select unit 0 on the second, then assigns each sampler a different texture with setTexture. setTexture trusts the previous reflected assignment and leaves the second shader uniform pointing at unit 0. Both samplers read the first texture.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts
- size: design
- cause: generic integer setter and texture setter share sampler state without coordination
- confidence: sure

## Deleting the current program leaves it and its shaders live
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:107 (deleteProgram)
- scenario: Dispose the last renderer after a draw and keep the WebGL context for reuse. If the last draw's program is current, deleteProgram only flags it for deletion until a different program is bound. forgetProgram clears the cached reference without unbinding it, and dispose never unbinds it, so the idle context keeps the executable and both attached shaders.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glCache.ts
- size: function
- cause: deferred GL program deletion without releasing current binding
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
