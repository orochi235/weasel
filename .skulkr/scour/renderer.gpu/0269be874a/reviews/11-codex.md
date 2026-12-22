## Packed texture uploads reject byte views the GPU API accepts
- where: packages/renderer/src/gpu/webgl/glResources.ts:143 (upload)
- scenario: Upload RGBA8 from a Uint32Array of packed pixels, or patch it with the same view. The declared packed-byte API accepts the view and the subtexture length check passes, but WebGL requires an unsigned byte view for UNSIGNED_BYTE and rejects the upload. Whole writes can still update the tracked dimensions after the rejected call.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: upload forwards the original view instead of its bytes
- confidence: sure

## Declared sampler-array elements can throw after link optimization
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:276 (setTexture)
- scenario: Declare a four-element sampler array and only sample element zero in the shader. GL can report an active length of one. A caller using the declared array metadata can set element one, but the eager assignment makes the setter throw instead of ignoring the optimized-out element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active sampler length used as declared length
- confidence: sure

## A sampler can be set without looking up its name
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:276 (setTexture)
- scenario: Look up only one of two active sampler names, then call setTexture on the other. It changes the second sampler because link reflection prepopulated samplerUnits, although the GPU program contract says setters ignore names left out of lookup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reflected units bypass lookup filtering
- confidence: sure

## Pick attachment mipmaps survive a clear or draw of new ids
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:176 (beginPass)
- scenario: Generate mipmaps for an id target's exposed ids texture, then clear or redraw that target and sample the ids texture minified in a later pass. The higher levels still contain the old ids. The pass invalidates only the color texture's mip chain.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only the first attachment has its mipmaps invalidated
- confidence: sure

## Frame reset preserves stale draw-buffer settings for pick targets
- where: packages/renderer/src/gpu/webgl/glCache.ts:40 (reset)
- scenario: On a shared GL context, another renderer binds the existing pick framebuffer and disables its second attachment between frames. The next beginFrame resets most cached state, but a color clear or draw requesting both attachments skips drawBuffers if the last cached setting was both. Pick pixels remain stale.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: per-framebuffer draw-buffer cache survives shared-context reset
- confidence: sure

## Canvas readback uses a disabled default read buffer
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:276 (readCanvasSync)
- scenario: A shared-context caller sets the default framebuffer's read buffer to NONE. Reading a painted renderer canvas then binds the default framebuffer but leaves NONE selected. GL rejects readPixels, so the returned array is transparent black even on a preserved canvas.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readback resets pack state but inherits read-buffer selection
- confidence: sure

## Multisample target bytes use the requested sample count instead of allocated storage
- where: packages/renderer/src/gpu/webgl/glTargets.ts:48 (createTarget)
- scenario: Request a two-sample target on a device that allocates four samples for RGBA8. GL rounds the renderbuffer allocation up, but target.samples reports two and target.bytes counts half of the color storage actually allocated.
- evidence: read
- severity: low
- fix:
- size: function
- cause: requested sample count reused as actual renderbuffer count
- confidence: sure

## A bitmap from another window bypasses alpha conversion
- where: packages/renderer/src/gpu/webgl/bitmapCanvas.ts:30 (withFlagHonoringSource)
- scenario: Pass a straight-alpha bitmap made by a same-origin iframe as an ImageBitmap source for a premultiplied texture. It can fail the current window's instanceof check and be uploaded directly. The bitmap upload ignores WebGL's premultiply flag, so ordinary translucent pixels stay straight and blend too brightly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: realm-specific bitmap detection
- confidence: likely

## Deleting the current program leaves its GL resources bound
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:106 (deleteProgram)
- scenario: Dispose the last renderer after a draw while the application retains the canvas and GL context. Deleting the current program forgets the cache entry and flags the program for deletion, but GL keeps the program and attached shaders alive until another program is bound. No subsequent draw is required after disposal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deletion does not release the current program binding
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

<!-- done: 9 findings, files read: 18 -->
