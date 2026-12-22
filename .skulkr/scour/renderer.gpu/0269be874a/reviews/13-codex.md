## Explicit picking outputs are reported as absent
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:66 (constructor)
- scenario: A custom GLSL program writes the pick color at location 1 and uses the documented ids:false option → writesIds is false because injection was skipped, so the renderer can omit its pick output.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/types.ts
- size: design
- cause: output capability inferred from source rewriting
- confidence: sure

## Active samplers bypass uniform lookup registration
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:277 (setTexture)
- scenario: Register only the public uniforms of a shader with a private sampler2D → setTexture on the omitted sampler still replaces its texture because linking populated samplerUnits for every active sampler. The program contract says omitted names are ignored.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reflected units bypass lookup gating
- confidence: sure

## A packed byte view can pass validation and still be rejected by WebGL
- where: packages/renderer/src/gpu/webgl/glResources.ts:233 (writeSubTexture)
- scenario: Pack RGBA8 colors as four bytes per cell in a Uint32Array and upload it as the documented ArrayBufferView → the bounds check counts the expected bytes, but GL rejects the view class for UNSIGNED_BYTE. WebGPU uploads the underlying bytes. Whole packed uploads have the same problem.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: byte-oriented API forwards the original view to typed GL upload
- confidence: sure

## A failed packed whole-image write records the requested size
- where: packages/renderer/src/gpu/webgl/glResources.ts:221 (writeTexture)
- scenario: Replace an 8×8 RGBA8 texture with a 16×16 image backed by a 256-byte view after forgetting to grow the upload buffer → GL rejects texImage2D and keeps the 8×8 image, while the wrapper records 16×16. A subsequent patch at x=8 passes wrapper validation and is dropped by GL.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/textureWrite.ts
- size: function
- cause: whole upload lacks byte-length validation before metadata updates
- confidence: sure

## ID attachment writes leave old mipmaps visible
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:176 (beginPass)
- scenario: Generate mipmaps on an exposed target.ids texture for a downscaled debug preview, then clear and redraw the target's picking contents → the preview still samples old ids at lower mip levels. The pass invalidates the color chain only.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mip invalidation omits the second attachment
- confidence: sure

## The intermediate MSAA blit still resolves a partial rectangle
- where: packages/renderer/src/gpu/webgl/glTargets.ts:117 (resolve)
- scenario: Resolve an edge tile smaller than the retained scratch target on ANGLE Metal → the first blit still requests the partial multisample resolve that the rendering traps guide says is unreliable. The staged path is supposed to resolve the whole scratch target first and crop only the single-sampled copy.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cropped dimensions used in the multisample leg
- confidence: likely

## Target creation reports success for incomplete framebuffers
- where: packages/renderer/src/gpu/webgl/glTargets.ts:48 (createTarget)
- scenario: Allocate a stencil target at a sample count taken from the canvas on a device where RGBA8 and DEPTH24_STENCIL8 round that request to different supported counts → the framebuffer is incomplete, but the caller gets a target and its subsequent clears and draws fail. TileTextures requests color and stencil with the same canvas-derived count.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: attachment sample counts and framebuffer completeness go unchecked
- confidence: likely

## A fresh frame retains cached draw-buffer routing for shared framebuffers
- where: packages/renderer/src/gpu/webgl/glCache.ts:38 (reset)
- scenario: Another context user changes an id target's draw buffers between frames to color-only → the renderer starts a frame and requests both attachments for a clear or draw, but the cached previous 'both' suppresses the call, leaving stale ids.
- evidence: read
- severity: low
- fix:
- size: line
- cause: per-frame state reset excludes framebuffer draw-buffer cache
- confidence: sure

## A disposed device leaves its restore callback registered
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:33 (constructor)
- scenario: Dispose the final renderer while retaining its canvas for another view → the device's independently installed callback stays on the canvas and enables the parallel-compile extension on subsequent restores. Repeating construction through the exported WebGLDevice constructor also accumulates callbacks on that canvas.
- evidence: read
- severity: low
- fix:
- size: function
- cause: anonymous restore listener has no disposal path
- confidence: sure

## Cross-realm bitmaps skip the alpha conversion path
- where: packages/renderer/src/gpu/webgl/bitmapCanvas.ts:31 (withFlagHonoringSource)
- scenario: Pass an ImageBitmap made by a same-origin iframe into the parent renderer and request premultiplied output from a straight bitmap → the parent realm's instanceof test misses it and the raw upload ignores the premultiply flag, so translucent pixels blend with straight RGB.
- evidence: read
- severity: low
- fix:
- size: function
- cause: realm-local bitmap detection
- confidence: sure

## Array element names can silently reassign a sampler's reserved unit
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:276 (setTexture)
- scenario: Look up both u_maps and u_maps[0] for a two-element sampler array, then set u_maps[0] by name and later replace element zero with setTexture('u_maps', replacement, 0) → the first write allocated a new unit and rewired the uniform, so the later update writes the old unit and the shader keeps sampling the earlier texture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sampler cache keys distinguish equivalent GLSL locations
- confidence: sure

## Deleting the current program leaves it resident on an idle context
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:107 (deleteProgram)
- scenario: Render a final frame and dispose the renderer while its canvas and context remain live → deleting the last bound program flags it for deletion but GL retains the actual program and its attached shaders until another program is bound. Cache invalidation only forgets the binding.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glCache.ts
- size: function
- cause: current program is forgotten without being unbound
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
